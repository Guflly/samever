# Contributing

Open an issue before a large change. Bug fixes and focused detector additions
can go straight to a pull request.

```sh
npm test
npm run check
```

A detector change should include:

- a small fixture showing the real file format
- one passing case and one conflict case
- no new runtime dependency unless it is unavoidable

Please use synthetic project data in tests. Never include real tokens, private
paths, or customer code.
