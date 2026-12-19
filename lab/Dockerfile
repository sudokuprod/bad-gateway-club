FROM python:3.13-slim-bookworm@sha256:73aa5faee130c60da030e105ec971ccf57473fbd22ce73bd6fc9ba99a40b838d
COPY service.py advanced.py advanced_models.py advanced_receipt.py advanced_jobs.py advanced_cases.py operations.py investigations.py relay.py aiops.py aiops_cases.py pulse.py studio.py release_view.py loadwave.py scenarios.py evidence.py telemetry.py resilience.py recovery.py audit.py desk.py tools.py catalog.py history.py restart.py shift.py panel.py bashrc /opt/bf/
# Cache imports once for all workers. The runtime filesystem stays read-only.
RUN cd /opt/bf && python -S -c "import audit, shift"
ENV HOME=/work PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /work
USER 10001:10001
ENTRYPOINT ["python", "-B", "-s", "/opt/bf/service.py"]
