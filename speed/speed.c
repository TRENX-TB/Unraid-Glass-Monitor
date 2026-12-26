/* The speed test's own little server. It exists only while a test runs: the app starts it, and it ends by itself.

   Built for 10 GbE and more on a modest processor: one thread per connection, so every core helps; what is sent is one megabyte that
   stays in the processor's cache, the way LibreSpeed's server does it (measured twice as fast as sendfile), and what arrives is
   counted and dropped inside the kernel (MSG_TRUNC), never copied. Nothing is read from or written to a disk.

     speed PORT KEY SECONDS     KEY has to be in every request; SECONDS without one and it ends

     GET  /down?k=KEY&c=N&n=B   B random bytes, or as many as go in 30 s
     POST /up?k=KEY&c=N         counts what arrives
     GET  /ping?k=KEY&c=N       WebSocket: answers every message with six numbers: bytes uploaded so far, microseconds, packets sent, packets
                                sent again, the round trip and the shortest round trip as this kernel sees them (microseconds)
     N, 0 to 63, keeps two devices apart that test at the same time.

   Two clocks for the delay. The page answers back at once, so the gaps between the times above are round trips through the browser. The
   kernel's own round trip leaves the browser out: every answer is a little longer than one packet, which makes the other side's
   kernel confirm it immediately. At 10 GbE a busy browser adds milliseconds of its own; only the second number tells it from the network. */
#define _GNU_SOURCE
#include <arpa/inet.h>
#include <errno.h>
#include <grp.h>
#include <linux/capability.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#include <poll.h>
#include <pthread.h>
#include <signal.h>
#include <stdatomic.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/prctl.h>
#include <sys/random.h>
#include <sys/socket.h>
#include <sys/syscall.h>
#include <time.h>
#include <unistd.h>

#define POOL (1 << 20)       /* bytes of randomness, sent round and round */
#define MAXCONN 64
#define HEAD 4096

static char *pool; static char key[80]; static size_t keylen;
static struct { atomic_llong up, sent, again; } count[64]; static atomic_int conns; static atomic_llong last;

static long long usec(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1000000LL + t.tv_nsec / 1000; }
static int put(int s, const void *b, size_t n) { const char *p = b; while (n) { ssize_t r = send(s, p, n, MSG_NOSIGNAL); if (r < 0 && errno == EINTR) continue; if (r <= 0) return -1; p += r; n -= (size_t)r; } return 0; }

/* ---- SHA-1 and base64, only for the WebSocket greeting (RFC 6455) ---- */
static uint32_t rol(uint32_t v, int n) { return v << n | v >> (32 - n); }
static void sha1(const uint8_t *d, size_t n, uint8_t out[20]) {
  uint32_t h[5] = {0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0}; uint8_t m[192] = {0}; size_t len = (n + 8) / 64 * 64 + 64;   /* n is at most 60 here */
  if (n > 120) { memset(out, 0, 20); return; }
  memcpy(m, d, n); m[n] = 0x80; for (int i = 0; i < 8; i++) m[len - 1 - i] = (uint8_t)((uint64_t)n * 8 >> (8 * i));
  for (size_t o = 0; o < len; o += 64) {
    uint32_t w[80], a = h[0], b = h[1], c = h[2], e = h[4], dd = h[3];
    for (int i = 0; i < 16; i++) w[i] = (uint32_t)m[o + i * 4] << 24 | (uint32_t)m[o + i * 4 + 1] << 16 | (uint32_t)m[o + i * 4 + 2] << 8 | m[o + i * 4 + 3];
    for (int i = 16; i < 80; i++) w[i] = rol(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    for (int i = 0; i < 80; i++) { uint32_t f = i < 20 ? (b & c) | (~b & dd) : i < 40 ? b ^ c ^ dd : i < 60 ? (b & c) | (b & dd) | (c & dd) : b ^ c ^ dd, k = i < 20 ? 0x5A827999 : i < 40 ? 0x6ED9EBA1 : i < 60 ? 0x8F1BBCDC : 0xCA62C1D6, t = rol(a, 5) + f + e + k + w[i]; e = dd; dd = c; c = rol(b, 30); b = a; a = t; }
    h[0] += a; h[1] += b; h[2] += c; h[3] += dd; h[4] += e;
  }
  for (int i = 0; i < 20; i++) out[i] = (uint8_t)(h[i / 4] >> (24 - 8 * (i % 4)));
}
static void b64(const uint8_t *d, char *o) { static const char t[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; int n = 0; for (int i = 0; i < 20; i += 3) { uint32_t v = (uint32_t)d[i] << 16 | (i + 1 < 20 ? (uint32_t)d[i + 1] << 8 : 0) | (i + 2 < 20 ? d[i + 2] : 0); o[n++] = t[v >> 18]; o[n++] = t[v >> 12 & 63]; o[n++] = i + 1 < 20 ? t[v >> 6 & 63] : '='; o[n++] = i + 2 < 20 ? t[v & 63] : '='; } o[n] = 0; }

/* a header's value, or 0. h is the whole request head, ended by \0 */
static const char *header(const char *h, const char *name, char *out, size_t max) { size_t l = strlen(name); for (const char *p = strstr(h, "\r\n"); p; p = strstr(p + 2, "\r\n")) if (!strncasecmp(p + 2, name, l) && p[2 + l] == ':') { p += 3 + l; while (*p == ' ') p++; size_t n = strcspn(p, "\r\n"); if (n >= max) return 0; memcpy(out, p, n); out[n] = 0; return out; } return 0; }
static int reply(int s, const char *code, const char *extra, const char *body) { char b[600]; int n = snprintf(b, sizeof b, "HTTP/1.1 %s\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: no-store\r\nContent-Type: text/plain\r\n%sContent-Length: %zu\r\n\r\n%s", code, extra, strlen(body), body); return put(s, b, (size_t)n); }

/* The kernel's own count of this connection: tcp_info in linux/tcp.h, packets sent again at byte 100, packets sent at 136 (glibc's copy of it ends before) */
/* n bytes; returns 0 when all went, and the connection can be used again */
static int down(int s, int c, long long n) {
  char h[260]; int hl = snprintf(h, sizeof h, "HTTP/1.1 200 OK\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: no-store, no-transform\r\nContent-Type: application/octet-stream\r\nContent-Length: %lld\r\n\r\n", n); if (put(s, h, (size_t)hl)) return -1;
  long long end = usec() + 30000000LL, t = 0, now; unsigned out = 0, re = 0; uint32_t i[64];
  while (n > 0) {
    if ((now = usec()) > end) return -1;
    ssize_t r = send(s, pool, n < POOL ? (size_t)n : POOL, MSG_NOSIGNAL); if (r < 0 && errno == EINTR) continue; if (r <= 0) return -1; n -= r;
    if (now - t > 50000) { t = now; atomic_store_explicit(&last, now, memory_order_relaxed); socklen_t l = sizeof i; if (!getsockopt(s, IPPROTO_TCP, TCP_INFO, i, &l) && l >= 140) { atomic_fetch_add(&count[c].sent, i[34] - out); atomic_fetch_add(&count[c].again, i[25] - re); out = i[34]; re = i[25]; } }
  }
  return 0;
}
/* takes in n bytes; returns 0 when all came */
static int up(int s, long long n, int c) {
  static char spare[4 << 20];   /* never written to: MSG_TRUNC drops the data in the kernel */
  long long t = usec();
  while (n > 0) { size_t want = n > (long long)sizeof spare ? sizeof spare : (size_t)n; ssize_t r = recv(s, spare, want, MSG_TRUNC); if (r < 0 && errno == EINTR) continue; if (r <= 0) return -1; n -= r; atomic_fetch_add_explicit(&count[c].up, r, memory_order_relaxed); if (usec() - t > 100000) { t = usec(); atomic_store_explicit(&last, t, memory_order_relaxed); } }
  return 0;
}
static void ping(int s, const char *h, int c) {
  char k[80], acc[40], b[256]; uint8_t d[20], f[256]; if (!header(h, "Sec-WebSocket-Key", k, 40)) { reply(s, "400 Bad Request", "", "WebSocket only"); return; }
  strcat(k, "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"); sha1((uint8_t *)k, strlen(k), d); b64(d, acc);
  int n = snprintf(b, sizeof b, "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: %s\r\n\r\n", acc); if (put(s, b, (size_t)n)) return;
  size_t have = 0;
  for (;;) {   /* small masked frames in, small plain frames out */
    ssize_t r = recv(s, f + have, sizeof f - have, 0); if (r < 0 && errno == EINTR) continue; if (r <= 0) return; have += (size_t)r;
    while (have >= 6) { size_t len = f[1] & 127, all = 6 + len; if (!(f[1] & 128) || len > 100) return; if (have < all) break; if ((f[0] & 15) == 8) return;
      char m[10300]; uint32_t i[64] = {0}; socklen_t il = sizeof i; getsockopt(s, IPPROTO_TCP, TCP_INFO, i, &il);   /* bytes 16, 68 and 148: packet size, round trip, the shortest one */
      int l = snprintf(m + 4, 200, "%lld %lld %lld %lld %u %u", (long long)atomic_load(&count[c].up), usec(), (long long)atomic_load(&count[c].sent), (long long)atomic_load(&count[c].again), i[17], il >= 152 ? i[37] : i[17]);
      int full = (int)(i[4] > 9900 ? 9900 : i[4] < 500 ? 500 : i[4]) + 200; memset(m + 4 + l, ' ', (size_t)(full - l)); m[0] = (char)0x81; m[1] = 126; m[2] = (char)(full >> 8); m[3] = (char)full; if (put(s, m, (size_t)full + 4)) return; atomic_store(&last, usec()); memmove(f, f + all, have - all); have -= all; }
  }
}

/* Everything here only needs its open port. Whatever other rights the app has stay with the app. */
static int harmless(void) {
  if (prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0) || prctl(PR_SET_DUMPABLE, 0, 0, 0, 0)) return -1;
  if (!getuid() && (setgroups(0, 0) || setresgid(65534, 65534, 65534) || setresuid(65534, 65534, 65534))) return -1;
  struct __user_cap_header_struct h = {_LINUX_CAPABILITY_VERSION_3, 0}; struct __user_cap_data_struct none[2] = {{0, 0, 0}, {0, 0, 0}};
  prctl(PR_CAP_AMBIENT, PR_CAP_AMBIENT_CLEAR_ALL, 0, 0, 0);   /* old kernels don't have it; the next line counts */
  return (int)syscall(SYS_capset, &h, none);
}

static void *serve(void *arg) {
  int s = (int)(intptr_t)arg, one = 1; char h[HEAD + 1]; size_t n = 0; struct timeval to = {15, 0}; setsockopt(s, IPPROTO_TCP, TCP_NODELAY, &one, sizeof one); setsockopt(s, SOL_SOCKET, SO_RCVTIMEO, &to, sizeof to); setsockopt(s, SOL_SOCKET, SO_SNDTIMEO, &to, sizeof to);
  for (;;) {
    char *e; while (!(e = memmem(h, n, "\r\n\r\n", 4))) { if (n >= HEAD) goto done; ssize_t r = recv(s, h + n, HEAD - n, 0); if (r < 0 && errno == EINTR) continue; if (r <= 0) goto done; n += (size_t)r; }
    if (memchr(h, 0, (size_t)(e - h))) goto done;   /* what follows the head may be anything */
    size_t head = (size_t)(e - h) + 4, extra = n - head; char rest[HEAD]; memcpy(rest, h + head, extra); e[2] = 0;
    char line[300]; size_t ll = strcspn(h, "\r\n"); if (ll >= sizeof line) goto done; memcpy(line, h, ll); line[ll] = 0;
    if (!strncmp(line, "OPTIONS ", 8)) { if (reply(s, "204 No Content", "Access-Control-Allow-Methods: GET, POST\r\nAccess-Control-Allow-Headers: *\r\nAccess-Control-Allow-Private-Network: true\r\nAccess-Control-Max-Age: 600\r\n", "")) goto done; memcpy(h, rest, extra); n = extra; continue; }
    char *q = strstr(line, "?k="), diff = 1; if (q && strlen(q + 3) > keylen && (q[3 + keylen] == ' ' || q[3 + keylen] == '&')) { diff = 0; for (size_t i = 0; i < keylen; i++) diff |= (char)(q[3 + i] ^ key[i]); }
    if (diff) { reply(s, "403 Forbidden", "", "no"); goto done; } atomic_store(&last, usec());
    const char *cs = strstr(line, "&c="); int c = cs ? atoi(cs + 3) & 63 : 0;
    if (!strncmp(line, "GET /down?", 10)) { const char *ns = strstr(line, "&n="); long long want = ns ? atoll(ns + 3) : 0; if (down(s, c, want > 0 ? want : 1000000000000LL)) goto done; memcpy(h, rest, extra); n = extra; continue; }
    if (!strncmp(line, "GET /ping?", 10)) { ping(s, h, c); goto done; }
    if (!strncmp(line, "POST /up?", 9)) { char v[32]; if (!header(h, "Content-Length", v, sizeof v)) { reply(s, "411 Length Required", "", ""); goto done; } long long body = atoll(v); if (body < 0) goto done; long long got = (long long)extra < body ? (long long)extra : body; atomic_fetch_add(&count[c].up, got); if (up(s, body - got, c) || reply(s, "200 OK", "", "ok")) goto done; n = 0; continue; }
    if (!strncmp(line, "GET /hello?", 11)) { if (reply(s, "200 OK", "", "speed")) goto done; memcpy(h, rest, extra); n = extra; continue; }
    reply(s, "404 Not Found", "", "no"); goto done;
  }
done:
  shutdown(s, SHUT_WR); close(s); atomic_fetch_sub(&conns, 1); return 0;
}

int main(int argc, char **argv) {
  if (argc != 4 || strlen(argv[2]) < 16 || strlen(argv[2]) >= sizeof key) { fprintf(stderr, "speed PORT KEY SECONDS\n"); return 2; }
  signal(SIGPIPE, SIG_IGN); strcpy(key, argv[2]); keylen = strlen(key); memset(argv[2], '*', keylen); long long idle = atoll(argv[3]) * 1000000LL; if (idle < 1000000) idle = 1000000;
  if (posix_memalign((void **)&pool, 2 << 20, 2 << 20)) { perror("memory"); return 1; } madvise(pool, 2 << 20, MADV_HUGEPAGE);
  uint64_t x[2]; if (getrandom(x, sizeof x, 0) != sizeof x) return 1; x[0] |= 1; for (size_t i = 0; i < POOL / 8; i++) { uint64_t a = x[0], b = x[1]; x[0] = b; a ^= a << 23; x[1] = a ^ b ^ a >> 17 ^ b >> 26; ((uint64_t *)(void *)pool)[i] = x[1] + b; }   /* noise that doesn't compress */
  int l = socket(AF_INET6, SOCK_STREAM | SOCK_CLOEXEC, 0), one = 1, zero = 0, v6 = l >= 0; if (!v6) l = socket(AF_INET, SOCK_STREAM | SOCK_CLOEXEC, 0); setsockopt(l, SOL_SOCKET, SO_REUSEADDR, &one, sizeof one); if (v6) setsockopt(l, IPPROTO_IPV6, IPV6_V6ONLY, &zero, sizeof zero);
  struct sockaddr_in6 a6 = {.sin6_family = AF_INET6, .sin6_port = htons((uint16_t)atoi(argv[1])), .sin6_addr = in6addr_any}; struct sockaddr_in a4 = {.sin_family = AF_INET, .sin_port = htons((uint16_t)atoi(argv[1]))};
  if (bind(l, v6 ? (void *)&a6 : (void *)&a4, v6 ? sizeof a6 : sizeof a4) || listen(l, 64)) { perror("port"); return 1; }
  if (harmless()) { perror("rights"); return 1; }
  puts("ready"); fflush(stdout); atomic_store(&last, usec()); pthread_attr_t at; pthread_attr_init(&at); pthread_attr_setdetachstate(&at, PTHREAD_CREATE_DETACHED); pthread_attr_setstacksize(&at, 1 << 18);
  for (;;) {
    struct pollfd pf = {l, POLLIN, 0}; int r = poll(&pf, 1, 1000); if (usec() - atomic_load(&last) > idle) return 0; if (r <= 0) continue;
    int s = accept4(l, 0, 0, SOCK_CLOEXEC); if (s < 0) continue; if (atomic_fetch_add(&conns, 1) >= MAXCONN) { atomic_fetch_sub(&conns, 1); close(s); continue; }
    pthread_t t; if (pthread_create(&t, &at, serve, (void *)(intptr_t)s)) { atomic_fetch_sub(&conns, 1); close(s); }
  }
}
