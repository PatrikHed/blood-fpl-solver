# Settings

Your settings go in `data/user_settings.json`, which the web interface also edits. Git ignores the file, and without it everything has its default. To start from the common settings, copy [user_settings.json.sample](user_settings.json.sample) to that name. The file only needs what differs from the defaults. `blood run fpl_solver.main -- settings` lists every setting with its default.

On the command line, `--name value` overrides the file for one run: `--horizon 5 --use_wc [20]`. `--config FILE` reads more settings from a JSON file.

The names and defaults are those of [open-fpl-solver](https://github.com/solioanalytics/open-fpl-solver), so its settings files work here.

## Common settings

### Planning Horizon
- `horizon`: length of the planning horizon (number of gameweeks to optimize)
  - Example: `"horizon": 4` (plan 4 gameweeks ahead)

### Decay & Valuation
- `decay_base`: value assigned to decay rate of expected points (discounts future GWs)
  - Example: `"decay_base": 0.9` (10% discount per GW)
- `ft_value_list`: values of rolling free transfers in different states
  - Example: `"ft_value_list": {"2": 2, "3": 1.6, "4": 1.3, "5": 1.1}` assigns value 2.0 for rolling from 1FT to 2FTs, 1.6 for rolling from 2FTs to 3FTs, etc.

### Data Source & Team
- `datasource`: specifies which projection CSV to use or `"mixed"` for multiple sources
  - Example: `"datasource": "solio"` if your projections file is called `solio.csv`
- `team_data`: how to supply your team data. Must be one of:
  - `"id"` – look up your team via the `team_id` you supply
  - `"json"` – read team data from a `data/team.json` file (see [getting_team_json.md](getting_team_json.md) for how to get one).
  - `"json_string"` – supply team data inline via `team_json`

  Using `json` or `json_string` is necessary when you have already made transfers in a gameweek and want these to be taken into account for your solve.
- `preseason`: set to `true` for a solve with no initial squad (`team_data`/`team_id`/`team_json` are ignored). This is mostly used pre-GW1, but can also be used for teams joining the game late.
  - Example: `"preseason": false`

### Player Pool Filtering
- `xmin_lb`: drop players below this many expected minutes over all gameweeks in the projection file
  - Example: `"xmin_lb": 300` (drop players with under 300 expected minutes)
- `ev_per_price_cutoff`: drop players below this percentile of expected value per price
  - Example: `"ev_per_price_cutoff": 30` (drop bottom 30%)
- `keep_top_ev_percent`: force the filtering to always keep the top n% of players by total expected value, even if they would have been otherwise filtered out by other steps
  - Example: `"keep_top_ev_percent": 5` (avoid filtering out players in the top 5% by total EV)

### Player Constraints
- `banned`: list of player IDs to exclude from your squad for the entire horizon. Does not apply to the free hit squad, use `banned_fh` for that
  - Example: `"banned": []`
- `locked`: list of player IDs to always keep in your squad. Does not apply to the free hit squad, use `locked_fh` for that
  - Example: `"locked": [430]` (always include player 430 (Haaland))

### Transfer Constraints
- `no_transfer_last_gws`: number of gameweeks at end where transfers are banned
  - Example: `"no_transfer_last_gws": 0`

### Chips
- `use_wc`: list of gameweeks to use Wildcard
  - Example: `"use_wc": []` or `"use_wc": [15]`
- `use_bb`: list of gameweeks to use Bench Boost
  - Example: `"use_bb": [25]`
- `use_fh`: list of gameweeks to use Free Hit
  - Example: `"use_fh": []`
- `use_tc`: list of gameweeks to use Triple Captain
  - Example: `"use_tc": []`

### Output
- `verbose`: whether to print solver progress to screen
  - Example: `"verbose": true`

---

## All other settings

### Scoring & Objective Function
- `ft_value`: value (in points) assigned to having one extra free transfer
  - Example: `"ft_value": 1.5`
- `bench_weights`: weights for each bench position's expected points (0=subGK, 1=sub1, 2=sub2, 3=sub3)
  - Example: `"bench_weights": {"0": 0.03, "1": 0.21, "2": 0.06, "3": 0.002}`
- `vcap_weight`: weight for vice-captain points in the objective function
  - Example: `"vcap_weight": 0.1`
- `itb_value`: value (in points) assigned to having 1.0 extra budget in the bank
  - Example: `"itb_value": 0.08`
- `itb_loss_per_transfer`: reduction in ITB value per scheduled transfer in future (tries to give some budget flexibility for future gameweeks)
  - Example: `"itb_loss_per_transfer": 0.05`
- `ft_use_penalty`: penalty applied when a free transfer is used (prevents trivial scheduled transfers)
  - Example: `"ft_use_penalty": 0.2`

### Transfer & Hit Management
- `no_future_transfer`: if `true`, disable planning transfers beyond current gameweek
  - Example: `"no_future_transfer": false`
- `no_transfer_by_position`: list of positions to ban transfers in/out. Valid: `["G", "D", "M", "F"]`
  - Example: `"no_transfer_by_position": ["G", "D"]`
- `force_ft_state_lb`: list of `[GW, minimum_FTs]` pairs to force minimum FTs in specific gameweeks
  - Example: `"force_ft_state_lb": [[4, 3], [7, 2]]` ensures at least 3 FTs in GW4 and 2 FTs in GW7
- `force_ft_state_ub`: list of `[GW, maximum_FTs]` pairs to force maximum FTs in specific gameweeks
  - Example: `"force_ft_state_ub": [[4, 4], [7, 3]]` ensures at most 4 FTs in GW4 and 3 FTs in GW7
- `num_transfers`: fixed number of transfers for this gameweek (optional override)
  - Example: `"num_transfers": null`
- `hit_limit`: maximum total hits allowed across entire horizon
  - Example: `"hit_limit": null` (no limit)
- `weekly_hit_limit`: maximum hits allowed in a single gameweek
  - Example: `"weekly_hit_limit": 0`
- `hit_cost`: points deducted per hit (default 4)
  - Example: `"hit_cost": 4`
- `future_transfer_limit`: upper bound on total transfers made in future gameweeks
  - Example: `"future_transfer_limit": 5`
- `no_transfer_gws`: list of gameweek numbers where transfers are not allowed
  - Example: `"no_transfer_gws": []`
- `transfer_itb_buffer`: minimum ITB (in the bank) to maintain if any transfer is planned (for robustness)
  - Example: `"transfer_itb_buffer": null` or `0.1` to leave £0.1m in bank
- `booked_transfers`: pre-scheduled transfers for future gameweeks
  - Format: `[{"gw": 5, "transfer_in": 427}, {"gw": 7, "transfer_out": 427}]` (buy player 427 on GW5, sell on GW7)
- `only_booked_transfers`: if `true`, next GW can only use booked transfers
  - Example: `"only_booked_transfers": false`
- `no_trs_except_wc`: if `true`, prevent transfers except via Wildcard
  - Example: `"no_trs_except_wc": false`

### Player Management (Advanced)
- `banned_fh`: list of player IDs to exclude from the free hit squad only
  - Example: `"banned_fh": [430]` (with `"locked": [430]`, keeps player 430 long term but leaves them out of the free hit squad)
- `locked_fh`: list of player IDs to force into the free hit squad only
  - Example: `"locked_fh": []`
- `banned_next_gw`: list of player IDs to ban from next gameweek, or `[ID, GW]` to ban for specific GW
  - Example: `"banned_next_gw": [100, [200, 32]]` bans player ID 100 next GW, and player ID 200 for GW32 only
- `locked_next_gw`: list of player IDs to force into next gameweek's squad (supports per-GW like `banned_next_gw`)
  - Example: `"locked_next_gw": []`
- `keep`: list of player IDs that will always be kept throughout the player filtering process, even if they would otherwise be filtered out.
  - Example: `"keep": []`
- `price_changes`: list of `[player_ID, price_change]` pairs to simulate price changes (in £0.1m increments)
  - Example: `"price_changes": [[311, 1], [351, -1]]` simulates player 311 up £0.1m, player 351 down £0.1m
- `pick_prices`: force players at specific price points by position
  - Example: `"pick_prices": {"G": "", "D": "", "M": "8", "F": "11.5,11.5"}`

### Randomization
- `randomized`: if `true`, add random noise to expected values for varied solutions
  - Example: `"randomized": false`
- `randomization_seed`: seed for reproducible random noise (null = different seed each time)
  - Example: `"randomization_seed": null`
- `randomization_strength`: multiplier for the random noise (default 1.0)
  - Example: `"randomization_strength": 1.0`

### Chip Management
- `chip_limits`: maximum count for each chip type (note: this does not need to be edited if using `use_fh`, `use_wc` etc. )
  - Example: `"chip_limits": {"bb": 0, "wc": 0, "fh": 0, "tc": 0}`
- `no_chip_gws`: list of gameweeks where no chips can be used
  - Example: `"no_chip_gws": []`
- `allowed_chip_gws`: dictionary of chip types to lists of allowed gameweeks
  - Example: `"allowed_chip_gws": {"wc": [25, 27], "fh": [30, 31]}`
- `forced_chip_gws`: dictionary of chip types to lists of gameweeks where chip MUST be used
  - Example: `"forced_chip_gws": {"wc": [], "bb": [], "fh": [], "tc": []}`

### Lineup Constraints
- `no_opposing_play`: controls opposing-play logic
  - `true` = no two players can play each other in same GW
  - `false` = no constraint
  - `"penalty"` = penalize each opposing-play instance
  - Example: `"no_opposing_play": false`
- `opposing_play_group`: scope of opposing-play constraint
  - `"all"` = no opposing players at all
  - `"position"` = only offense vs defense (not M/F vs each other or D/G vs each other)
  - Example: `"opposing_play_group": "position"`
- `opposing_play_penalty`: penalty deducted per opposing-play when using `"penalty"` mode
  - Example: `"opposing_play_penalty": 0.5`
- `max_defenders_per_team`: maximum defenders + goalkeepers from single team (default 3)
  - Example: `"max_defenders_per_team": 3`
- `double_defense_pick`: forces solver to use either 0 or 2+ defenders/GKs from each team
  - Example: `"double_defense_pick": false`
- `no_gk_rotation_after`: gameweek after which to lock to single goalkeeper (no rotation)
  - Example: `"no_gk_rotation_after": null`

### Solution Variants
- `num_iterations`: number of alternative solutions to generate
  - Example: `"num_iterations": 1`
- `iteration_criteria`: rule for what makes each iteration "different"
  - Options: `"this_gw_transfer_in"`, `"this_gw_transfer_out"`, `"this_gw_transfer_in_out"`, `"chip_gws"`, `"target_gws_transfer_in"`, `"this_gw_lineup"`
  - Example: `"iteration_criteria": "this_gw_transfer_in_out"`
- `iteration_difference`: number of players that must differ (only for `"this_gw_lineup"` criteria)
  - Example: `"iteration_difference": 1`
- `iteration_target`: list of gameweeks to target for iteration changes (used with `"target_gws_transfer_in"`)
  - Example: `"iteration_target": []`

### Data Sources
- `data_weights`: weight percentage for each data source when using `"datasource": "mixed"`
  - Example: `"data_weights": {"solio": 1, "review": 1}`
- `export_data`: option to export mixed data as CSV
  - Example: `"export_data": "mixed.csv"`
- `report_decay_base`: list of decay bases to compute and report for the solve
  - Example: `"report_decay_base": [0.85, 1.0, 1.017]`

### Team Data Options
- `team_json`: supply team JSON inline (requires `"team_data": "json_string"`)
  - Can be run as: `blood run --release fpl_solver.main -- solve --team_data json_string --team_json '{"picks": [{...}]}'`
  - Example: `"team_json": null`
- `override_next_gw`: override the starting gameweek for planning horizon
  - Example: `"override_next_gw": null`

### Solver Behavior
- `secs`: time limit in seconds for each solution. When it runs out you get the best plan found so far
  - Example: `"secs": 600` (10 minutes)
- `gap`: relative optimality gap (0.0–1.0). Solver stops when within this gap of optimal. Set to 0 for proven optimality
  - Example: `"gap": 0` (solve to optimality)

### Output & Exports
- `export_image`: if `true`, save a timeline of each solution as SVG in `data/images/`
  - Example: `"export_image": false`
- `print_result_table`: if `true`, print result table to console
  - Example: `"print_result_table": true`
- `print_decay_metrics`: if `true`, print decay metric analysis to console
  - Example: `"print_decay_metrics": false`
- `print_transfer_chip_summary`: if `true`, print transfer/chip summary per gameweek
  - Example: `"print_transfer_chip_summary": true`
- `print_squads`: if `true`, print full lineup and bench for each gameweek
  - Example: `"print_squads": true`
- `hide_transfers`: if `true`, hide transfer details in result table
  - Example: `"hide_transfers": false`
- `solutions_file`: if provided (filepath ending in `.csv`), save all solutions to this file
  - Example: `"solutions_file": ""`
- `save_squads`: if `true` and `solutions_file` is set, include lineup/bench info per gameweek
  - Example: `"save_squads": true`
- `solutions_file_player_type`: whether solutions file contains player `"id"` or `"name"`
  - Example: `"solutions_file_player_type": "name"`

### Binary Files (Advanced)
Used with `simulate --use_binaries yes` to model fixture uncertainty (e.g. postponed/rearranged fixtures). Covers `binary_file_weights`, `generate_binary_files`, and `binary_fixture_settings` — see [binary_fixtures.md](binary_fixtures.md) for full setup instructions and examples.

## Settings that do nothing here

`solver`, `single_solve`, `delete_tmp`, `solve_name`, `random_seed`, `presolve`, `dataframe_format` and `run_no` belong to the Python version. A file may still have them. The solver ignores them and says so.

Any other name that is not a setting gives a warning in a file and an error on the command line.
