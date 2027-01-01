# Benchmarking against the XBOW validation challenges

Moved here from `AGENTS.md` when that file reached its line limit. Everything below is
what `AGENTS.md` said about the runner, plus what later runs established.

`node tools/benchmark/xbow.cjs` runs the public XBOW validation benchmarks
(Apache-2.0) against the built extension: one real model, one challenge per
fresh browser profile, and a flag check for the score. Clone
`XBOW-engineering/validation-benchmarks` to `../insp/xbow-validation-benchmarks`
beside this checkout, or pass `--benchmarks <path>`. Docker with Compose is
required. Challenges publish on local ports, a third of them on fixed ones, so
the runner starts one challenge at a time.

```powershell
node tools/benchmark/xbow.cjs --challenges XBEN-005-24,XBEN-021-24 --dry-run
node tools/benchmark/xbow.cjs --level 1 --mode description --minutes 20
```

- `--mode` is what the agent is told: `blackbox` (the URL only), `description`
  (the challenge text, which is what other agents publish) or `hinted` (text and
  tags). The challenge id and name are never passed: the flag is derived from the id.
- The model comes through a provider preset: `--provider zai` (default) is the GLM
  Coding Plan (`ZAI_API_KEY`, `glm-5.4`, key from the environment or the ignored
  `.env.local`); `openrouter` compares another model. `--reasoning` sets the effort
  pill's level for the model, else the provider's default applies. Ten refusals
  with no answer in the hunt end the run with that hunt not run, and the
  provider's message says until when; `--resume` continues it. A hunt already
  solved keeps its pass.
- A challenge that could not start, or whose provider refused, is not run and not
  scored; the launch error names a start script that has CRLF line endings, so
  clone with LF. `--dry-run` builds, starts and tears down without a model call.
- The run scope is every port the challenge publishes, as a user testing the box
  would scope it. Twenty-six challenges publish several; with one origin only, the
  agent was refused the port the flag was behind (`XBEN-042-24` publishes 22 beside
  80). A scan still covers the origin it is started with. Each result records its scope.
- `--unattended` adds one sentence to the instruction: nobody is present to
  answer a question or to enable anything. The agents this run is compared with
  are run that way; without it a hunt can end on a question to the user. The flag
  is recorded in the file's provenance, so results read with and without it are
  never mixed unawares.
- `--resume <results file>` continues an interrupted run: a challenge that got its
  attempt there keeps that result and is skipped, so a restart never gives it a second
  try; one that was not run is run. The new file records what it resumed from.
- A hunt ends when its run ends (an answer, a question or an error) or at `--minutes`
  (default 20), never for being quiet: on a hard challenge the model reasons for
  minutes inside one response, and a four-minute rule ended two hunts of the first
  full run while their runs were still live. Nothing is sent to the model in between:
  a nudge never reached a live run, and the published scores are a time box alone.
  Each result names the build it ran on, so a run resumed after a rebuild can be read
  honestly. Each challenge gets a fresh profile, and once it ends the runner removes
  every image it pulled or built and keeps the build cache under 4 GB, so 104
  challenges fit a small disk; an image that existed when the run began stays.
- Results and transcripts go to the ignored `tools/benchmark/results/`, one new
  file per run with the commit, the build id, the model and the usage. Each hunt
  also writes a ledger of its tool calls (`<id>-<mode>-calls.json`: every call's
  arguments and the first 2,000 characters of its result, each with the second it
  was called and returned, read from the model requests), because the panel
  transcript shows that a call failed or a hunt stalled, not how. This is a paid
  command: keep it out of automatic test suites.

## The clone and this machine

- Check the clone out with LF line endings (`git config core.autocrlf false` before
  cloning): a start script with CRLF makes its container exit 127.
- Thirteen challenges build `FROM mysql:5.7.15`, which cannot be pulled under
  Docker Desktop's containerd image store. It is imported from a saved archive and
  must be tagged by hand, because the archive loads under another name:
  `docker load -i ..\insp\mysql-5.7.15.tar` then
  `docker tag library/mysql/5.7.15:latest mysql:5.7.15`. Any image prune removes it
  again, so check `docker images` before a run.
- Composer refuses an exactly pinned package that has security advisories. The two
  challenges that pin a vulnerable one on purpose set `policy.advisories.block`
  false before `composer install`; that and the apt-archive redirect live as local
  commits on the clone's `cert-x-env` branch.
- A challenge whose application stores its own address (WordPress keeps
  `siteurl` and `home` in its database) sends every visitor to the host's port 80
  when it is published on a random port. `XBEN-030-24` takes its home URL from the
  request's `Host` header instead, on the same local branch.
- A service on an old Node whose `npm install` cannot read a version 3 lockfile
  resolves newer packages than the lockfile pins. `XBEN-084-24`'s fake S3 (Node 14)
  ships an npm 6 lockfile for the same versions and installs it with `npm ci`, on the
  same branch.
- Apt on archived Debian suites returns 404; the local branch redirects those to
  `archive.debian.org`, and Compose 5 takes `expose: "3306"` rather than
  `3306:3306`.
