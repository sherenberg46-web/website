FROM python:3.12-alpine
WORKDIR /srv
COPY preview/ /srv/preview/
COPY images/ /srv/images/
COPY logo.png /srv/logo.png
RUN cp /srv/preview/index.html /srv/index.html
USER 65534:65534
ENV PORT=8080 PYTHONUNBUFFERED=1
EXPOSE 8080
CMD ["sh", "-c", "exec python -m http.server \"$PORT\" --bind 0.0.0.0 --directory /srv"]
