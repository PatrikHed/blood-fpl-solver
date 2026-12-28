<img src="assets/icon.svg" width="64" height="64" alt="">

# Blood-fpl-solver

A Fantasy Premier League planner. You give it expected points for every player and it finds the best transfers, line-ups, captains and chips for the coming gameweeks, with a web interface or from the command line.

This is a fork of [open-fpl-solver](https://github.com/solioanalytics/open-fpl-solver), rewritten from Python in [Blood](https://github.com/anomalyco/blood). [LinSolve](https://github.com/PatrikHed/linsolve) solves the model instead of HiGHS. The settings keep their names, meanings and defaults.

## Getting started

You need Blood 0.0.25. The workspace pins that version, and Blood downloads it if you have another one. You also need `curl`, which macOS and most Linux systems have.

```sh
git clone https://github.com/PatrikHed/blood-fpl-solver.git
cd blood-fpl-solver
blood run --release fpl_solver.main -- serve
```

Then open http://localhost:8080.

1. **Projections.** Drop in a CSV file with expected points and minutes. The page shows what it read before it saves anything. It takes files from Solio, FPL Review and Mikkel.
2. **Team.** Give your team ID, or paste your team's data if you have already made transfers this gameweek.
3. **Settings.** Change what you like. Each setting is saved as you change it.
4. **Solve.** The plan appears with one column per gameweek.

The Simulations page solves many times with noise on the projections and counts which moves keep coming back.

The switch next to Solve chooses where LinSolve runs, for single solves and simulations:

- **Server** runs it in the program you started, on every core.
- **Browser** runs it in the page, as WebAssembly. Each solve has one core, and a simulation runs several at once. Keep the page open until it is done.

Both find equally good plans, unless the time limit stops one of them first. The server makes the model either way, checks the browser's answer against it and saves the plan. Your browser remembers the choice. The command line always solves in the program itself.

The server only listens on your own computer. It has no login, so don't put it on a network.

## Command line

```sh
blood build --release apps/fpl -o fpl-solver

./fpl-solver solve --team_id 1234 --horizon 5 --use_wc 20
./fpl-solver simulate --count 100
./fpl-solver sensitivity --all_gws yes
./fpl-solver compare --bb none,24,25 --fh none,29
./fpl-solver import --file ~/Downloads/projections.csv --name solio
./fpl-solver settings
```

Run it from this folder, since it reads and writes `data/`. `help` explains every command. The command line and the web interface share `data/user_settings.json`, projections and results.

[data/README.md](data/README.md) explains the settings.

## How it compares with the Python version

I ran both on the same 52 problems, which cover every chip, the transfer and line-up rules, preseason and all ways to ask for several solutions. The scores were equal in all of them.

LinSolve gets a different formulation of the same problem, where free transfers are a path from one gameweek to the next. That matters more than the solver. Two examples, each run alone on the same Mac:

| Problem | Python and HiGHS | Blood and LinSolve |
|---|---|---|
| 8 gameweeks, no chips | 28 s | 1.1 s |
| 5 gameweeks, one each of Wildcard, Bench Boost and Triple Captain to place | 28 s | 2.5 s |

It is still slow when it may place all four chips itself. Five gameweeks took 22 seconds, and eight were 2.9% from proved optimal after 45. `secs` and `gap` decide when to stop.

Some things differ:

- Settings that contradict each other, such as the same player locked and banned, give an error that says so.
- A club may have more than three players in your squad only until you make a transfer, as in the game.
- Noise in simulations follows the same formula, but a seed gives other numbers than in Python.
- The timeline of a plan is an SVG file.
- `solver` and seven other settings of the Python version do nothing. [The list](data/README.md#settings-that-do-nothing-here) is in the settings guide.
- `run_parallel.py` became `compare`, and the scripts that asked questions now take arguments.

## The code

| | |
|---|---|
| `pkg/fpl` | Settings, projections, the model and its answers. It cannot read files or use the network. |
| `apps/fpl` | The command line, the FPL API and the web server |
| `apps/fpl/web` | The web page. Plain HTML, CSS and JavaScript without a build step |

`linsolve.js` and `linsolve.wasm` in `apps/fpl/web` are copies from [`apps/wasm`](https://github.com/PatrikHed/linsolve/tree/ca45993aeb04ec40541bbdff19c1a0ac9fb8543d/apps/wasm) in LinSolve, at the commit that `package.lock` names. Copy both again when you update LinSolve.

```sh
blood check
blood test pkg/fpl/
blood test apps/fpl/
```

The model's tests try every possible transfer in a small game and compare the best with what the solver says.

The program fetches FPL's data with `curl` because Blood's own client only speaks TLS 1.3 and FPL's servers only 1.2. Answers stay in `.cache/` for five minutes.

## Licence

[Apache 2.0, with a commercial licence for commercial use](LICENSE), as for open-fpl-solver. Its authors ask you to contact them at info@fploptimized.com before you use it commercially.

This fork replaces all of its code. The settings guide, the guides in `data/` and the model's rules come from the original by Sertalp B. Cay, Chris Musson and its contributors.

Created in [T3 Code](https://t3.codes).
