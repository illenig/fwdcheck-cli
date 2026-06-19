# fwdcheck-cli

Checks whether a local TCP forward reaches a remote service and reports the round-trip time. It opens a single socket, waits for the connection or timeout, and prints a compact result.

```sh
node --experimental-strip-types src/cli.ts localhost:5432 --timeout 2
```

Use `--json` for machine-readable output. The checker exits 0 on success, 1 on a failed connection, and 2 on usage errors.

Tests run with `npm test`.
