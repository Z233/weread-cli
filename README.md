# WeRead CLI

A command-line tool for fetching notes and highlights from WeChat Reading (微信读书).

Built with [Effect-TS](https://effect.website/) and [@effect/cli](https://github.com/Effect-TS/effect/tree/main/packages/cli).

## Features

- Login via QR code scanning
- Support for CookieCloud authentication
- List all books with notes
- Fetch highlights and reviews for any book
- JSON output for scripting
- Compile to standalone binary

## Installation

```bash
# Clone and install
git clone <repo>
cd weread-cli
bun install

# Run directly
bun src/main.ts --help

# Or build standalone binary
bun run build:binary
./weread --help
```

## Usage

### Login

```bash
# Login via browser QR code
weread login

# Check login status
weread whoami

# Logout (clear saved cookies)
weread logout
```

### Fetching Data

```bash
# List all books with notes
weread list

# List as JSON
weread list --json

# Get highlights and reviews for a book
weread get <bookId>

# Get only highlights
weread get <bookId> --highlights

# Get only reviews
weread get <bookId> --reviews

# Output as JSON
weread get <bookId> --json
```

## Authentication

The CLI tries authentication sources in this order:

1. **Environment variable**: `WEREAD_COOKIE`
2. **Local cache**: `~/.config/weread/cookies.json`
3. **CookieCloud**: If configured via environment variables

### CookieCloud Setup

```bash
export COOKIECLOUD_SERVER="https://your-cookiecloud-server"
export COOKIECLOUD_UUID="your-uuid"
export COOKIECLOUD_PASSWORD="your-password"
```

## Development

```bash
# Run TypeScript directly
bun src/main.ts <command>

# Type check
bun run build

# Lint
bun run lint

# Auto-fix lint issues
bun run lint:fix

# Build standalone binary
bun run build:binary
```

## Architecture

The project uses Effect-TS for:

- **Type-safe errors**: All errors are tagged and tracked at the type level
- **Dependency injection**: Services are composed using Layers
- **Async operations**: Effects provide structured concurrency

### Services

- `AuthService` - Authentication flow (env > cache > CookieCloud)
- `CookieStore` - Local cookie persistence
- `CookieCloud` - CookieCloud integration
- `WereadClient` - WeChat Reading API client

## License

MIT
