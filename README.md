# samever

Catch runtime version drift before CI does.

```sh
npx github:Guflly/samever
```

`samever` compares the Node.js and Python versions declared across:

- version files (`.nvmrc`, `.node-version`, `.python-version`)
- `package.json` and `pyproject.toml`
- `Dockerfile` images
- GitHub Actions
- `.tool-versions` and `.mise.toml`

`samever` passes when the declarations overlap and exits with code `1` when they
cannot all describe the same runtime.

```text
node
  ✓ .nvmrc:1                       22.14.0
  ✓ package.json                   >=22 <23
  ✗ Dockerfile:1                   20-alpine

  No Node.js version satisfies every declaration.
```

Use `samever --json` for machine-readable output or `samever ./path/to/repo`
to check another directory.

No config, network calls, or runtime dependencies.

## Contributing

Small, tested adapters are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

MIT
