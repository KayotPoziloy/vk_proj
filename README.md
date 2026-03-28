### Видео

https://drive.google.com/file/d/1cmAMFI9FZTO-X6IeVu5YN5888tVm9AKV/view?usp=sharing

### О проекте

Проект представляет собой веб-приложение для проведения квизов в реальном времени.
В системе есть две роли:

- organizer — создаёт квизы, настраивает их, запускает сессии и управляет ходом игры
- player — подключается к квизу по коду комнаты, отвечает на вопросы и видит результаты

### Приложение покрывает основной сценарий:

- регистрация и авторизация пользователей
- создание квиза
- настройка category, rules и времени на вопрос
- добавление вопросов с одиночным и множественным выбором
- поддержка изображения у вопроса через image_url
- запуск live-сессии по room code
- прохождение квиза участниками в реальном времени
- подсчёт очков и показ leaderboard
- история участия у player
- история проведённых сессий у organizer

### Стек технологий

Frontend:

- React 18
- Vite
- React Router
- Axios
- Socket.IO Client
- Radix UI primitives
- Recharts
- Motion

Backend:

- Node.js
- Express
- Prisma ORM
- PostgreSQL
- JWT
- Socket.IO
- Zod

Тесты и dev tooling:

- Jest
- Supertest
- Nodemon

### Реализованные страницы и функции

Frontend-страницы:

1. LoginPage

- вход в систему

2. RegisterPage

- регистрация organizer и player

3. OrganizerDashboard

- список созданных квизов
- запуск квиза
- история проведённых сессий

4. CreateQuizPage

- создание квиза
- ввод названия
- ввод category
- ввод rules
- настройка time per question
- добавление вопросов
- добавление image_url
- добавление single-choice и multiple-choice ответов

5. LobbyPage

- lobby организатора
- room code
- список подключённых игроков
- запуск квиза

6. LiveQuizPage

- live-экран организатора
- показ текущего вопроса
- таймер
- статистика ответов
- переход к следующему вопросу
- завершение квиза и переход к leaderboard

7. PlayerJoinPage

- вход игрока в комнату по room code
- ввод nickname

8. PlayerLobbyPage

- pre-start экран игрока до запуска квиза
- отображение quiz title
- отображение category
- отображение rules
- ожидание старта квиза

9. QuizQuestionPage

- показ текущего вопроса игроку
- показ изображения у вопроса
- выбор ответа
- отправка ответа
- таймер
- автоматический переход к результатам после завершения квиза

10. LeaderboardPage

- итоговый экран результатов
- сортировка игроков по очкам
- отображение победителей

11. PlayerDashboardPage

- история участия игрока
- название квиза
- дата участия
- итоговый score
- место в leaderboard

Эндпоинты

Базовый префикс backend API:

- /api

Auth:

- POST /api/auth/register
  регистрация пользователя
- POST /api/auth/login
  авторизация пользователя
- GET /api/auth/me/participation-history
  история участия текущего player

Quizzes:

- POST /api/quizzes
  создание квиза
- GET /api/quizzes
  список квизов текущего organizer
- GET /api/quizzes/:id
  получение квиза по id
- GET /api/quizzes/:id/questions
  получение вопросов квиза
- DELETE /api/quizzes/:id
  удаление квиза

Questions:

- POST /api/questions
  создание вопроса для квиза

Sessions:

- POST /api/sessions/create
  создание сессии квиза
- POST /api/sessions/join
  вход игрока в сессию по room code
- POST /api/sessions/start
  старт квиза
- POST /api/sessions/next-question
  переход к следующему вопросу
- POST /api/sessions/end
  завершение квиза
- GET /api/sessions/organizer/history
  история сессий organizer
- GET /api/sessions/code/:roomCode
  получение данных сессии по коду комнаты
- GET /api/sessions/:id/leaderboard
  получение leaderboard
- GET /api/sessions/:id/current-question
  получение текущего вопроса активной сессии
- GET /api/sessions/:id
  получение сессии по id

Answers:

- POST /api/answers/submit
  отправка ответа игроком

Socket.IO events:

- join_room
- player_joined
- quiz_started
- new_question
- answer_result
- answer_stats
- leaderboard_update
- quiz_finished
- start_quiz
- submit_answer
- next_question
- end_quiz

### Архитектура и структура проекта (включая схему бд)

Общая структура:

- front/
  frontend-приложение на React + Vite

- back/
  backend-приложение на Express + Prisma + PostgreSQL

Структура backend:

- back/src/controllers
  обработчики HTTP-запросов
- back/src/routes
  описание API-маршрутов
- back/src/services
  бизнес-логика
- back/src/middleware
  auth, validation, error handling
- back/src/validators
  схемы валидации Zod
- back/prisma
  Prisma schema и миграции

Структура frontend:

- front/src/pages
  экранные страницы
- front/src/api
  HTTP API-клиенты и нормализация данных
- front/src/hooks
  socket/session hooks
- front/src/components
  UI-компоненты и route guards
- front/src/utils
  вспомогательные утилиты и хранение session state

Схема БД:

1. User

- id
- email
- password
- role
- created_at

Связи:

- organizer создаёт Quiz
- player участвует через PlayerSession

2. Quiz

- id
- title
- category
- rules
- creator_id
- time_per_question
- created_at

Связи:

- принадлежит User
- содержит Question
- используется в Session

3. Question

- id
- quiz_id
- text
- image_url
- type
- order_index

Связи:

- принадлежит Quiz
- содержит Answer

4. Answer

- id
- question_id
- text
- is_correct

Связи:

- принадлежит Question

5. Session

- id
- quiz_id
- room_code
- status
- current_question_index
- started_at
- finished_at
- current_question_started_at

Связи:

- принадлежит Quiz
- содержит PlayerSession

6. PlayerSession

- id
- session_id
- user_id
- nickname
- score
- joined_at

Связи:

- принадлежит Session
- может быть связан с User
- содержит PlayerAnswer

7. PlayerAnswer

- id
- player_session_id
- question_id
- answer_id
- answered_at

Связи:

- связывает игрока, вопрос и выбранный ответ

Ключевые архитектурные принципы:

- backend разделён на route -> controller -> service
- realtime построен на Socket.IO
- постоянное хранение данных обеспечивается PostgreSQL + Prisma
- role-based access control реализован на middleware уровне
- participant ответы проверяются сервером по таймеру, а не только на клиенте

### Сборка и запуск

Требования:

- Node.js
- npm
- PostgreSQL

1. Настроить backend env

Нужны переменные:

- DATABASE_URL
- PORT
- JWT_SECRET

2. Настроить frontend env

Нужны переменные:

- VITE_API_BASE_URL
- VITE_SOCKET_URL

3. Установить зависимости

Для backend:

- перейти в директорию back
- выполнить npm install

Для frontend:

- перейти в директорию front
- выполнить npm install

4. Применить миграции Prisma

В директории back:

- npm run prisma:migrate
- npm run prisma:generate

5. Запустить backend

В директории back:

- npm run dev

6. Запустить frontend

В директории front:

- npm run dev

Итог:

- backend по умолчанию работает на порту из PORT
- frontend Vite поднимается локально и общается с backend через VITE_API_BASE_URL

Запуск тестов

Backend тесты:

В директории back:

- npm test

Что покрывают тесты:

- auth
- quizzes
- questions
- sessions
- socket events
- role-based access
- answer deadline

Frontend:

- production-сборка проверяется командой:
  npm run build
