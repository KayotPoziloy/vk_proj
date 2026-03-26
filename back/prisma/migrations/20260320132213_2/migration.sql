/*
  Warnings:

  - A unique constraint covering the columns `[player_session_id,question_id,answer_id]` on the table `PlayerAnswer` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[quiz_id,order_index]` on the table `Question` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "PlayerAnswer_player_session_id_question_id_answer_id_key" ON "PlayerAnswer"("player_session_id", "question_id", "answer_id");

-- CreateIndex
CREATE UNIQUE INDEX "Question_quiz_id_order_index_key" ON "Question"("quiz_id", "order_index");
