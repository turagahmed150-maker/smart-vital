# Smart Vitals: Intelligent Patient Monitoring System

> A prototype that streams simulated patient vital signs, classifies each reading as Normal, Warning or Critical, alerts the assigned clinician, and shows trends on a clinician dashboard.

**Student:** Md Toriqul Islam · **Student ID:** 98168824 · **Module:** CMS22301 Intelligent Systems and Emerging Technologies · Ravensbourne University London

## What it does
Smart Vitals is a remote monitoring pilot for MedLink Community Health Trust. Wearable sensors (simulated in software) send each patient's heart rate, SpO2, blood pressure, temperature and, for patients with diabetes, blood glucose. Every reading is classified as Normal, Warning or Critical. When a reading is Critical, the assigned clinician gets one alert for the episode, with the patient ID, the time and every failing vital; an alert nobody acknowledges is escalated. Clinicians see only their own patients, review trends and history, and set alert thresholds for each patient.

No real patient data is used at any stage.

## Live demo
**https://smart-vital.vercel.app**

Choose **Sign in** and pick a demo account (passcode `medlink-demo`). The dashboard is hosted on Vercel and reaches the backend (API, model, MQTT broker and simulator), which runs in Docker on my machine and is published through an ngrok tunnel. The live data is only available while that machine is running; at other times the dashboard cannot reach the service.

## Architecture
![Architecture](docs/architecture.png)

Readings come from simulated wearables on the patient side (the edge) and travel over MQTT to the API in the cloud. There they are validated, classified by the trained model, stored per patient and turned into alerts for the assigned clinician. A light rule on each device keeps warning, and buffers its readings, when the cloud cannot be reached. The clinician dashboard reaches the API through its own small server, which keeps the sign-in token in an httpOnly cookie and fetches new readings every second. The broker, the API, the simulator and the dashboard run as containers with Docker Compose. Key decisions: [`docs/adr/`](docs/adr/) (ADR 4: architecture, ADR 5: access control, ADR 6: how the dashboard connects).

**Current status (6 December 2026):**
- **Built, connected and tested:** the simulator, the trained model, the backend (MQTT feed, API, database, alerts and access control) and the clinician dashboard. The dashboard shows the API's live readings, the model's verdict and confidence, and its alerts. All four services run in containers with one `docker compose up --build` (T12), and an API outage loses no readings (T27).
- **Written:** ethics, security and sustainability checklist with a threat model, test evidence with screenshots, the report (`docs/report/report.md`) and the presentation plan.
- **To do:** checking the AI declaration in my own words, adding the repository link to the report, finishing the slides and rehearsing the demonstration to 10 minutes.

## How the requirements are met
See [`docs/requirements-checklist.md`](docs/requirements-checklist.md): each requirement, where it is implemented, and the test that proves it. The test cases and their results are in [`docs/test-plan.md`](docs/test-plan.md).

## Data
Simulated by my own code (`simulator/`): 240 patients whose risk group comes from their chronic conditions and history, one reading a minute for 3 hours, with deterioration episodes, sensor noise, dropouts and impossible values built in. How the readings and labels are made: [`data/DATA_CARD.md`](data/DATA_CARD.md). No real patient data is used.

## Model and results
Gradient boosting on the latest reading plus the patient's recent readings, answering Critical at 20% certainty, with a NEWS2-style safety net: any single vital scoring 3 points makes the reading Critical at once (ADR 3). Tested on 48 patients no model saw:

| Measure | Baseline (always Normal) | Points rule on the reading | First model (random forest) | My final decision | My target |
|---|---|---|---|---|---|
| Recall for Critical | 0.000 | 0.828 | 0.847 | **0.904** | at least 0.90 |
| False alarms per 100 Normal readings | 0 | 0.06 | 0.09 | **0.07** | at most 1 |
| F1 (macro) | 0.294 | 0.829 | 0.824 | **0.831** | |
| Recall for Critical when a vital is missing | 0.000 | 0.646 | 0.707 | **0.854** | |

Against the patients' true state (before the deliberate 2% label noise) it finds 96.4% of Critical readings, and replayed as alerts it caught all 52 true Critical episodes. Comparison of five approaches, cross-validation, confusion matrices, alert-level and per-group results: [`docs/results/model_comparison.md`](docs/results/model_comparison.md); first model: [`docs/results/first_model.md`](docs/results/first_model.md); the comparison argued: [`docs/approaches.md`](docs/approaches.md).

## How to run it

### The clinician dashboard
Requires Node.js 20 or later.

```bash
cd dashboard
npm install
npm run dev
```

Start the backend first (below), and copy `dashboard/.env.example` to `dashboard/.env.local` once so the dashboard connects to the API. Open http://localhost:3000, choose **Sign in** and pick a demo account (passcode `medlink-demo`). Without `.env.local` the dashboard runs a browser-only demonstration instead. Full details, demo accounts and the dashboard's own tests: [`dashboard/README.md`](dashboard/README.md).

```bash
cd dashboard
npm test         # 131 unit tests (Vitest)
```

### The simulator, model and tests (Python)
Requires Python 3.12.

```bash
python -m venv .venv
.venv\Scripts\activate          # Windows; on macOS or Linux: source .venv/bin/activate
pip install -r requirements.txt
pytest                          # 129 tests, including 29 API tests
```

### The backend: MQTT broker, API and simulated wearables
Copy `.env.example` to `.env` once (it holds the demo password and the device key; git ignores `.env`). Then either:

```bash
docker compose up --build       # broker, API, simulator and dashboard (http://localhost:3000)
```

Docker is the recommended way to run it. Its broker (Mosquitto) holds readings for the API if the API restarts, so none are lost (test T27). The local broker below does not.

Or, without Docker, in three terminals with the virtual environment active:

```bash
amqtt -c mqtt/local-broker.yaml                           # MQTT broker on 127.0.0.1:1883
uvicorn app.main:create_app --factory --port 8000         # the API
python -m simulator.publish --broker 127.0.0.1 --tick 3   # 60 simulated wearables
```

The API's interactive documentation is at http://localhost:8000/docs. Endpoints, how a reading is handled and the settings: [`app/README.md`](app/README.md).

To rebuild the data and the models from scratch:

```bash
python -m simulator.dataset     # writes data/smart_vitals_*.csv (same seed, same data)
cd notebooks
jupyter nbconvert --to notebook --execute --inplace 01_first_model.ipynb
jupyter nbconvert --to notebook --execute --inplace 02_model_comparison.ipynb
```

## Assumptions and limitations
See [`docs/assumptions.md`](docs/assumptions.md). The dashboard's limitations are listed in [`dashboard/README.md`](dashboard/README.md#limitations).

## Use of AI tools
I used an AI coding assistant, **Claude Code (Anthropic)**, running in Visual Studio Code, throughout this project, from November to December 2026. This section sets out what it did, what I did and how its work was checked, as the university's regulations on AI require.

**How I worked with it.** I worked in phases. For each phase I set the goal and the rules from the brief and the starter guide. The assistant proposed options and produced the code or text. I ran and previewed the result on my own machine, and approved it before it was committed to the repository.

**What the AI assistant did**
- **Code:** wrote most of the code, from my instructions and decisions:
  - the patient simulator and training data generator;
  - the model notebooks and the model comparison;
  - the FastAPI backend (MQTT ingest, classification, alerts, storage, access control);
  - the Python and dashboard tests;
  - the Dockerfiles and Docker Compose set-up;
  - the clinician dashboard and its connection to the API.
- **Design and late fixes:** audited the dashboard against a design checklist and redesigned it, recording the direction in `dashboard/DESIGN.md`; fixed the history chart so it no longer joins readings across a gap in the feed; added the 30 min / All range switch.
- **Running the system:** ran the tests, the end-to-end measurements and the container tests, and captured the screenshots in `docs/results/`.
- **Documents:** drafted the written documents:
  - the requirements checklist, test plan, assumptions log, ADRs and data card;
  - the ethics and security checklist, the design plan write-up and the presentation plan;
  - the technical report, including the reflection in section 8, drafted from the record of the project;
  - the slide deck (`docs/report/Smart-Vitals-presentation.pptx`), built from screenshots of the running dashboard.

**What I did**
- **Brief:** chose how to interpret the brief, and set the requirements and the rules the work had to follow.
- **Decisions:** chose between the options the assistant presented. The decisions and the evidence behind them are recorded in the architecture decision records (`docs/adr/`).
- **Review:** previewed and approved each phase before it was committed.
- **Testing by hand:** used the running dashboard myself and reported problems, such as the history chart drawing a line across a gap in the readings, which the assistant then fixed.

**How the work was checked.** I did not take the assistant's output on trust:
- Every result in the report comes from the code in the repository and can be reproduced from it.
- Figures were checked against the data. One figure the assistant first wrote for the training data's label mix was wrong and was corrected (section 8 of the report).
- Tests were designed to break the system, not only to confirm it. Stopping the API (T27) showed that a claim of no lost readings was wrong, which led to the fix in the broker's settings.

**Responsibility.** I have read the code and documents submitted, and I take responsibility for them. No real patient data was given to the AI tool or used anywhere in the project.

## References
Harvard style: [`docs/report/references.md`](docs/report/references.md).
