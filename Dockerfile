# Node seul, sans paquet npm. Tesseract lit les tickets de caisse sur place (français et allemand).
FROM node:22-alpine
RUN apk add --no-cache tesseract-ocr tesseract-ocr-data-fra tesseract-ocr-data-deu tzdata
WORKDIR /app
COPY package.json ./
COPY partage ./partage
COPY serveur ./serveur
COPY public ./public
USER node
CMD ["node", "--disable-warning=ExperimentalWarning", "serveur/index.js"]
