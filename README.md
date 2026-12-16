# Gamedev

- [Game implementation](game/): install and run the browser project here.
- [Content and balance authoring guide](game/docs/modding.md): edit game data, test balance changes, and add units or buildings.
- [Development plan](plan/repo/docs/plan/overview.md): scope, game rules, architecture, work packages and progress.

```sh
cd game
nvm use
npm ci
npm run dev
```

The current foundation build is not a playable game. From the repository root, validate the plan with `python3 plan/research/_work/wp/check_wp_plan.py`.
