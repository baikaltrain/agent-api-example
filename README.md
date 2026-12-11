# BaikalTrain Agent API — пример интеграции (Next.js)

Эталонный пример партнёрского сайта бронирования туров на **Next.js 15 (App Router, TypeScript, Tailwind CSS v4)**, работающий с [BaikalTrain Agent API](https://docs.baikaltrain.ru/) и официальным пакетом [`@baikaltrain/agent-api`](https://www.npmjs.com/package/@baikaltrain/agent-api).

> **Поддержка и баг-репорты:** этот репозиторий также является публичным приёмником [Issues](https://github.com/baikaltrain/agent-api-example/issues) для партнёрского API `/api/v1`, песочницы `sandbox.baikaltrain.ru`, пакета `@baikaltrain/agent-api` и документации `docs.baikaltrain.ru`.

### Полезные ссылки
- Документация API: https://docs.baikaltrain.ru/
- OpenAPI 3.1: https://docs.baikaltrain.ru/openapi.json
- Для AI-ассистентов: [`/llms.txt`](https://docs.baikaltrain.ru/llms.txt) · [`/llms-full.txt`](https://docs.baikaltrain.ru/llms-full.txt)
- Публичная песочница: `https://sandbox.baikaltrain.ru/api/v1` (`Authorization: Bearer sandbox`)
- Локальная песочница (Docker): `docker run --rm -p 3001:3001 ghcr.io/baikaltrain/agent-api-sandbox:latest`
- npm-пакет: https://www.npmjs.com/package/@baikaltrain/agent-api

## Возможности

- **Локальная авторизация (httpOnly cookie):** вход по логину и паролю, подписанная HMAC-SHA256 `httpOnly`-сессия (`bt_session`). Просмотр каталога и схем рейсов доступен всем, создание предброни и раздел «Мои бронирования» защищены авторизацией.
- **Каталог рейсов (`/`):** серверная загрузка `GET /tours` с валидацией `PublicToursResponseSchema`, карточки рейсов с временем отправления по Иркутску (`UTC+8`), свободными местами, тарифами и режимом бронирования.
- **Схема вагона, выбор мест и доп. услуг (`/tours/[round]`):**
  - для рейсов со схемой (`noSeats: false`, например `TEST0001`) — интерактивный компонент `<Wagon />` из `@baikaltrain/agent-api/react`, переключение между вагонами, выбор мест в нескольких вагонах, легенда `WAGON_COLORS`, допуслуги (питание), автобусный трансфер (`busShip` + `tour.busPrice`) и младенцы без места (`infant`);
  - для рейсов без выбора мест (`noSeats: true`, например `TEST0002`) — выбор по количеству пассажиров (`count`), поддержка тарифа `pens` (`Пенсионер`) из `RoundData.prices` без отрисовки схемы;
  - точный предварительный расчёт стоимости по формуле API (`basePrice + sum(services) + (busShip && needBus ? busPrice : 0)`).
- **Оформление предброни и управление заявками (`/bookings`, `/bookings/[bookId]`):**
  - создание предброни (`POST /bookings`) с серверной валидацией `PublicPrebookingSchema`;
  - список заявок (`POST /bookings/query`) с фильтрацией по датам (конвертация включительной даты UI в полуинтервал `[dateFrom, dateTo)`), статусам 1С, `onlyMy` и лимиту;
  - карточка заявки (`GET /bookings/{bookId}`) с таймером TTL (`ttlPreBookPortal` от `portalPreOrderDate || bookDate`), сверкой расчётной цены с `sumBill`, корректным приоритетом `status` над `portalStatus`, подтверждением (`POST /confirm`), отменой (`POST /cancel`) и скачиванием PDF/ZIP документов (`POST /docs`).
- **Безопасность:** все запросы к BaikalTrain API и хранение `BAIKALTRAIN_API_KEY` выполняются строго на сервере (Server Components и Route Handlers `/api/*`). Токен не попадает в клиентский бандл.

## Тестовые учётные записи (демо-вход)

Подсказка с логинами/паролями и кнопками автозаполнения также выводится на странице `/login`:

| Логин | Пароль | Пользователь |
| --- | --- | --- |
| `agent` | `baikal2026` | Петрова Анна (Менеджер агентства) |
| `manager` | `demo1234` | Сидоров Алексей (Старший менеджер) |

## Быстрый старт

1. Клонируйте репозиторий и установите зависимости:

```bash
git clone https://github.com/baikaltrain/agent-api-example.git
cd agent-api-example
cp .env.example .env.local
npm install
```

2. В `.env.local` по умолчанию уже указана публичная песочница (`https://sandbox.baikaltrain.ru/api/v1`, ключ `sandbox`). При необходимости можно переключить на локальный Docker-контейнер (`http://localhost:3001/api/v1`):

```env
BAIKALTRAIN_API_URL=https://sandbox.baikaltrain.ru/api/v1
BAIKALTRAIN_API_KEY=sandbox
SESSION_SECRET=local-sandbox-session-secret-baikaltrain-demo-2026
```

3. Запустите dev-сервер:

```bash
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

## Проверка сборки

```bash
npm run typecheck
npm run build
npm run start
```

## Переключение на продакшен

Замените в `.env.local` (или переменных среды деплоя) два параметра:

```env
BAIKALTRAIN_API_URL=https://portal.baikaltrain.ru/api/v1
BAIKALTRAIN_API_KEY=bt_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
SESSION_SECRET=<длинный-случайный-секрет>
COOKIE_SECURE=true
```

## Структура проекта

- `src/lib/baikaltrain.ts` — серверный клиент BaikalTrain API (обработка HTTP-ошибок прокси и бизнес-ошибок 1С `HTTP 200 + result: 400`).
- `src/lib/auth.ts` — локальные пользователи и HMAC-подписанная `httpOnly`-сессия.
- `src/lib/pricing.ts` — формула расчёта стоимости (включая `busShip` + `busPrice` и категорию `pens` из `RoundData.prices`).
- `src/lib/booking-helpers.ts` — расчёт статуса (`status` приоритетнее `portalStatus`), TTL предброни и форматирование дат Иркутска (`Asia/Irkutsk`).
- `src/app/api/**` — серверные Route Handlers (`/api/auth/*`, `/api/tours`, `/api/rounds/[round]`, `/api/bookings/*`).
- `src/app/page.tsx` — каталог туров.
- `src/app/tours/[round]/page.tsx` — страница рейса, схема вагонов `<Wagon />` и форма предброни.
- `src/app/bookings/page.tsx` и `src/app/bookings/[bookId]/page.tsx` — список и карточка заявок.

## Вопросы и баг-репорты

Нашли расхождение в документации, ошибку в `/api/v1`, песочнице или пакете `@baikaltrain/agent-api`? Создайте [Issue в этом репозитории](https://github.com/baikaltrain/agent-api-example/issues/new/choose).

Не прикладывайте боевые API-ключи (`bt_live_…`) и персональные данные пассажиров.
