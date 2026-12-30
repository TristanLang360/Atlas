# Atlas

Atlas is a local planning board for people and AI agents. Explore a dependency graph, edit task briefs, link research, reserve work, inspect changes and collect independent review evidence. The browser and the Model Context Protocol (MCP) server share one local SQLite journal per project.

## Run on macOS

1. Install [Python 3.11 or newer](https://www.python.org/downloads/macos/) with SQLite support. Use a current browser. No Node installation, model key or paid service is needed to run the board.
2. Download the repository ZIP and extract it. Keep the folder together. Double-click **Start Atlas.command**. If Finder does not run the script, inspect the downloaded source and use Terminal in the extracted folder.
3. Open **http://127.0.0.1:47833/** if your browser does not open automatically. The sample project has two linked tasks for a bird guide. Use Command+K to search, right-click text to edit, and Command+Z or Shift+Command+Z to undo or redo. Keep Terminal running. Press Control+C there to stop.

Terminal launch from the extracted folder works without executable permissions.

```sh
python3 -B atlas.py
```

To keep the browser closed use `python3 -B atlas.py --no-browser`. On Windows use `python -B atlas.py`. This portable version runs in the browser. It omits the Windows native shell, system tray integration, vendor logos and project-specific game screens. The sample is independent of any existing Atlas installation.

## Connect an agent

Run the following in the extracted directory and merge the printed entry into your client's local MCP configuration. The generated paths refer to this computer. Regenerate after moving the folder.

```sh
python3 -B atlas.py --mcp-config
```

For clients that take a command and arguments separately, use the printed Python executable and argument array. Launch a separate MCP process for each chat. The client manages the process over standard input and output. The browser URL is only for the UI. MCP works with the browser closed. Restart the client after changing configuration.

Try this first with your agent.

> Use roadmap_projects, then roadmap_start with project demo and limit 1. Read GUIDE-1 with roadmap_query. Explain what GUIDE-2 is waiting for. Leave all records unchanged.

The client should discover 20 tools. Supply project explicitly unless the client's working directory is inside the corresponding registered project. The server attributes work to the session ID the client passes to its child processes: CODEX_THREAD_ID from Codex, otherwise CLAUDE_CODE_SESSION_ID from Claude Code. Clients with neither can supply a real thread_id for claimed attribution on ordinary writes. Only a distinct reviewer with inherited identity and evidence can close a task. Never manufacture an identity to bypass review. For Claude Code MCP writes, pass the current shell’s CLAUDE_CODE_SESSION_ID as thread_id. Atlas compares the supplied value with the inherited MCP ID and rejects missing or different values. [Claude Code can launch MCP with a different ID on implicit resume](https://code.claude.com/docs/en/env-vars). If they differ, restart with an explicit `claude --resume <session-id>` and reconnect. The shell value is supplied by the client and cannot authenticate a human or detect a deliberately false report. Always use a separate reviewer.

## Use your own project

From the Atlas folder, register an existing local directory with an unused lowercase ID and a unique display name. Substitute your actual path.

```sh
python3 -B backend/projects.py register fieldwork "Fieldwork" "$HOME/Documents/Fieldwork"
python3 -B backend/projects.py list
python3 -B backend/cli.py start '{"project":"fieldwork","limit":1}'
```

Refresh the browser and select the project. Read roadmap_milestones, then write a plan with its current revision, objective and a list of milestones. Each has id, title, question, gate and tasks. New plans can use empty task lists. Add tasks via roadmap_create with a milestone custom field, explicit dependencies, next action, test and pass condition. Inspect roadmap_plan and roadmap_next before claiming. Use roadmap_update for progress and evidence. Submit review and release for another chat. Use roadmap_research for studies and roadmap_history to inspect a conflict. Run `python3 -B backend/cli.py tools` for exact schemas and `python3 -B backend/cli.py start '{"project":"demo","full":true}'` for the workflow.

## Release a stuck task

An agent that crashes or resumes with a new session ID can leave a task reserved. In the board, open the task's status, choose **Release stuck task** and give a reason. A working task becomes Paused, other statuses stay as they are, and any agent can claim it again. History records the previous holder and your reason. Agents have no tool for this. Check that the session has really stopped first, because Atlas cannot tell it to stop.

## Local data and safety

Data lives in `~/Library/Application Support/Atlas Mac/` by default. The registry is projects.sqlite, task journals are projects/ID/roadmap.sqlite, and Example is the sample evidence root. Other evidence stays under each registered folder. Use the same absolute ATLAS_MAC_HOME in both processes to choose another location. Keep this directory outside the repository. Drawings and UI preferences are browser-local. No automatic sync or migration is included.

Only run on a trusted single-user device. Keep the server on loopback. Never expose it through port forwarding. Local process identities are self-reported provenance. Reviewers must check actual files and results. Keep secrets out of task and history fields. Back up referenced evidence separately. After an ambiguous write, read history before retrying.

## Backups

While the board is running, Atlas saves the registry and every task journal once a day to `backups/` inside the data directory. It uses SQLite's online backup, so agents can keep working, and keeps the newest 14 complete snapshots. A failed journal copy is recorded in the failed list in atlas-backup-v1.json. Partial snapshots rotate separately (up to 14) and the hourly check retries that day. Atlas leaves folders without its manifest alone. Save one at any time with `python3 -B atlas.py --backup`. Agents using MCP without the board running do not trigger backups. The copies are on the same disk, so include the data directory in Time Machine or another backup as well.

To restore, choose a snapshot with an empty failed list and confirm the expected files are present. Stop the board and every agent client. Move the current `projects.sqlite` and `projects/` aside, along with any `-wal` and `-shm` files, then copy both from the chosen backup folder into the data directory.

## Verify or rebuild

Stop any running copy first. The smoke check starts a temporary loopback server on port 47833, launches a real stdio client/server exchange, tests shared records and restart persistence, and removes the temporary project.

```sh
python3 -B atlas.py --check
python3 -B -m unittest discover -s tests
```

For an optional frontend rebuild use a recent Node.js with npm in the ui folder, then run `npm ci` and `npm run build`. The supplied ui/dist includes the built React UI, Lucide icons and locally hosted Inter and Architects Daughter fonts. Third-party license notices are in licenses/. The Python backend uses only the standard library.

Based on Atlas MCP 1.6.0. Tested with a Windows-hosted loopback server, headless Chrome and isolated MCP processes. Native macOS launch and Safari behavior still need confirmation.
