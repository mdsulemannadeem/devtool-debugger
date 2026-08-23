# Report Export

## Start

Start RabbitMQ first:

```powershell
docker compose up -d
```

Then start the services in separate terminals:

```powershell
cd packages/report-svc
npm run dev
```

```powershell
cd packages/gateway
npm run dev
```

The report service listens on `http://localhost:8084`.

## API

- `GET /health` checks service availability.
- `GET /report` returns JSON with network, error, performance, and security events.
- `GET /report/markdown` returns the same snapshot as Markdown.

The capture service mirrors events into dedicated `report-*` queues so the report service does not compete with the gateway for the original queues.

## Browser Export

Build and reload the extension:

```powershell
cd packages/extension
npm run build
```

Open the DevTools panel and use **Export report**:

- **JSON** downloads the `/report` response.
- **Markdown** downloads the `/report/markdown` response.
- **PDF** captures the report snapshot with `html2canvas` and writes A4 pages with `jsPDF`.

PDF generation adds pages when the rendered report exceeds one A4 page. Large reports are capped at 1,000 events per category in memory to keep browser rendering manageable.

## Verification

With RabbitMQ and report-svc running, open these URLs in a browser:

- http://localhost:8084/health
- http://localhost:8084/report
- http://localhost:8084/report/markdown

Then trigger network, error, performance, and security events from the extension and download all three formats from the panel.