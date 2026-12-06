# Running the whole system in containers (T12, T27)

Run on 6 December 2026 with Docker Desktop 29.9 on Windows 11, from an empty Docker volume set.

## T12: `docker compose up --build`

```
SERVICE     IMAGE                   STATUS                   PORTS
api         smartvitals-backend     Up 4 minutes (healthy)   127.0.0.1:8000->8000/tcp
broker      eclipse-mosquitto:2.0   Up 5 minutes             127.0.0.1:1883->1883/tcp
dashboard   smartvitals-dashboard   Up 10 minutes            127.0.0.1:3000->3000/tcp
simulator   smartvitals-backend     Up 10 minutes            8000/tcp
```

- All four services started with one command. The API passed its health check before the simulator and the dashboard started (`depends_on: service_healthy`).
- `GET /health` 40 seconds after start: `{"status":"ok","model":true,"critical_threshold":0.2,"mqtt":{"connected":true,"messages":{"stored":480,"duplicate":3}}}`. The model was loaded, and 480 readings had arrived through Mosquitto.
- **Sign-in through the dashboard container** (`http://localhost:3000/api/auth/login`) set the session cookie. Dr Amara Okafor's 20 patients came back.
- **Alert path in containers:** *Simulate deterioration* for P001 was accepted (202). An alert opened for clinician C01, decided by the model, at a reading the points rule scored only 2 (SpO2 93.7%, temperature 38.5 °C).
- Image sizes: API and simulator 708 MB (one shared image), dashboard 312 MB, Mosquitto 24.7 MB. Everything listens on 127.0.0.1 only.
- Screenshot: `screenshots/09-docker-patient.png`. The dashboard served from its container shows "Live · Smart Vitals service" and the model's verdict for P010.

**Result: Pass.**

## T27: stop the API for 60 s while the devices keep publishing

On 29 November this test failed with the lightweight local broker (amqtt): one patient's history had a 63-second gap. It was re-run with Mosquitto in containers, counting every reading taken in 57-second windows for all 60 patients (straight from the database).

| Run | Before the outage | During the outage | After the outage |
|---|---|---|---|
| 1: Mosquitto with default settings | about 1,100 | **934** | 1,140 |
| 2: Mosquitto with `max_queued_messages 100000` | 1,124 | **1,129** | 1,131 |

- **Run 1** showed the API's persistent session working: readings taken during the outage arrived after the restart. But about 15% were still lost. Mosquitto keeps at most 1,000 messages for a client that is away, and 60 patients produce about 1,200 in a minute.
- **Run 2** raised that limit in `mqtt/mosquitto.conf`. Every reading taken during the outage was stored. All of them arrived between 4 and 36 seconds after the API came back, and were filed at the time they were taken; 12 arrived late enough to be marked late. No alert was raised wrongly.
- With a queue of 100,000 messages, the broker can cover about 80 minutes of API downtime at the pilot's rate.

**Result: Pass with Mosquitto, as configured in `docker-compose.yml`.** The local preview without Docker still uses amqtt, which does not queue for an absent API. Use the containers for the demonstration.
