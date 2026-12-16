FROM python:3.13-slim-bookworm@sha256:73aa5faee130c60da030e105ec971ccf57473fbd22ce73bd6fc9ba99a40b838d
COPY service.py audit.py desk.py tools.py catalog.py history.py restart.py shift.py panel.py bashrc /opt/bf/
ENV HOME=/work PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /work
USER 10001:10001
ENTRYPOINT ["python", "-B", "-s", "/opt/bf/service.py"]
