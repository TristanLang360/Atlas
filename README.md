# Atlas

Atlas helps AI agents coordinate work on large projects. It gives each agent a way to check what’s true before it acts, so a fresh session is less likely to hallucinate progress, repeat work or build on an unfinished task.

Agents use the **Model Context Protocol (MCP)** to read and update a shared project history. The browser app is for people who want to see what the agents are doing, inspect evidence or step in. Agents can work with the browser closed.

[Download Atlas](https://github.com/vanatorr/Atlas/archive/refs/heads/main.zip) · [Connect an agent](docs/guide.md#connect-an-agent) · [Set up a project](docs/guide.md#use-your-own-project)

## Business example · Moving 24 stores to a new order system

An agent imports 12,480 orders. The old system also has 12,480 rows. Can the team switch over?

One missing order and one duplicate would give exactly the same count.

In this example, the agent leaves **Reconcile orders** in review. The next agent reads the acceptance test, compares order IDs and totals against the source export, and checks for duplicates. If the check fails, it records the discrepancy so the next session knows where to pick up.

![Northline Retail’s 100-task migration. Order reconciliation is in review, inventory needs testing and finance is waiting for a payment export.](docs/retail.png)

Meanwhile, the data agent can merge duplicate customers and the support agent can test redirects. The missing payment export holds up the invoice work. Nobody has to reconstruct those relationships from a dozen chats.

<details>
<summary>See the migration dependencies and live assignments</summary>

![Customer import and help desk work can proceed while invoice reconciliation is blocked.](docs/migration.png)

</details>

## What an agent does with Atlas

1. **Recover context.** `roadmap_start` returns the current milestone, accepted work, active assignments and tasks ready to start. The agent can open one task with `roadmap_query` and check its history.
2. **Reserve the work.** `roadmap_claim` checks the task revision and ownership. If two agents try to claim the same revision, only one succeeds.
3. **Leave a handoff.** `roadmap_update` records what changed, what failed, where the evidence lives and what to try next. `roadmap_release` frees the task for another session.
4. **Check the result.** A separate reviewer has to challenge the claim and cite evidence for the revision being accepted. Atlas checks the revision, reviewer identity and evidence files. The reviewer still has to read the files and verify the result.

These checks give agents fewer reasons to guess. They can’t guarantee that an agent’s report is accurate.

## Game example · Building a storm at sea

In *Tidefall*, the physics agent has submitted its capsize model for review. The recovery test depends on that model. While the reviewer checks it, the terrain agent can place kelp beds and another agent can test the spray animation.

![Storm crossing in Tidefall. Physics is in review, terrain is in progress and the animation is ready to test.](docs/detail.png)

<details>
<summary>Explore all 100 tasks across four milestones and five departments</summary>

![Tidefall production graph from the first playable build to the launch candidate.](docs/whiteboard.png)

![The human view of assignments, blockers and recent changes during Storm crossing.](docs/overview.png)

</details>

## Try it with your agent

Install [Python 3.11 or newer](https://www.python.org/downloads/), unzip Atlas and run this from the extracted folder.

```sh
python3 -B atlas.py --mcp-config
```

Add the printed configuration to your MCP client, reconnect it and try this prompt.

> Read the Atlas demo project. What’s blocking GUIDE-2? Show me the prerequisite and its acceptance test. Leave the records unchanged.

The included demo is a small bird guide. The retail and game screenshots show larger fictional projects.

To follow along in your browser, run `python3 -B atlas.py` or double-click **Start Atlas.command** on macOS. On Windows, use `python` in place of `python3`. The [local app](http://127.0.0.1:47833/) and MCP server share the same SQLite data on your computer.

[Project setup, storage and backups](docs/guide.md)
