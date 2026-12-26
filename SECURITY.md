# Security

## Reporting a hole

Please don't open a public issue. Use **Security → Report a vulnerability** on this repository's page: only the maintainers see it.

Say which version you use, how the app is set up (Unraid's template, Compose, reverse proxy, password or not), and how the hole can be used, with the steps if you have them. Leave out real passwords, codes, API keys and addresses.

You get an answer within a week. Once there's a fix, it's released together with a note that thanks you by name, if you like.

## Supported versions

The newest one. Fixes aren't carried back to older ones.

## What the app protects, and what it doesn't

**It's made for a home or office network.** Without a password, everybody who can reach the port can see everything the app shows. Don't open the port to the internet; use a VPN, or a reverse proxy with HTTPS and a password.

It's meant to hold against:

- web pages that make your browser press buttons here (CSRF), show the app in a hidden frame, or point their own name at its address (DNS rebinding)
- a server you added that sends nonsense or script code instead of readings
- somebody guessing the password or the code
- broken requests and floods of them
- a damaged or hostile backup file: all of it is checked before anything is used
- being used to reach a cloud provider's metadata address

It can't protect against:

- **somebody who already controls Docker or root on the server.** Docker's socket gives full power over the machine to whoever may use it, whatever this app allows. That's true of every app that shows containers. The README shows how to put a proxy in front of the socket.
- **people who may sign in.** There's one password and no roles. Whoever is in can add checks and webhooks, and so make the app send requests into your network.
- **listeners on the network** when you use it without HTTPS.

## Where secrets are

| | |
|---|---|
| Other servers' codes and API keys, tokens for alerts | `config.json` in the app's data folder, readable by the app's own user. Never sent to the browser |
| This server's code | the same file, or `code` in the older data container's folder. Shown in Settings, on a client's page and in its log. Without a password, everybody who can open that page can read it |
| Backup files | none of the above: no codes, keys, tokens, passwords or addresses |
| The password | only in the container's settings. The app never writes it down; sessions are kept as hashes |
