<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import questionBank from '@/data/californiaDmvQuestions.json'
import { clearDmvMissCounts, loadDmvMissCounts, recordDmvMiss } from '@/services/dmvPractice'
import { applyTheme, loadTheme, saveTheme, type Theme } from '@/services/theme'

type AnswerKey = 'A' | 'B' | 'C' | 'D'
type QuizQuestion = (typeof questionBank.questions)[number]

function shuffleOptions(question: QuizQuestion) {
  const options = Object.entries(question.options).map(([key, text]) => ({
    key: key as AnswerKey,
    text,
  }))
  for (let index = options.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1))
    ;[options[index], options[target]] = [options[target]!, options[index]!]
  }
  return options
}

function createSession(questions: QuizQuestion[]) {
  return {
    questions,
    currentIndex: 0,
    displayedOptions: shuffleOptions(questions[0]!),
    selectedAnswer: null as AnswerKey | null,
    submittedAnswer: null as AnswerKey | null,
    correctCount: 0,
    finished: false,
    shuffled: false,
  }
}

const fullQuiz = ref(createSession([...questionBank.questions]))
const reviewQuiz = ref<ReturnType<typeof createSession> | null>(null)
const session = computed(() => reviewQuiz.value ?? fullQuiz.value)
const missCounts = ref(loadDmvMissCounts())
const showMissed = ref(false)
const theme = ref<Theme>(loadTheme())
const missedHeading = ref<HTMLElement | null>(null)
const quizHeading = ref<HTMLElement | null>(null)

const currentQuestion = computed(() => session.value.questions[session.value.currentIndex]!)
const isCorrect = computed(
  () => session.value.submittedAnswer === currentQuestion.value.correct_answer,
)
const progress = computed(
  () => ((session.value.currentIndex + 1) / session.value.questions.length) * 100,
)
const missedQuestions = computed(() =>
  questionBank.questions
    .filter((question) => missCount(question) > 0)
    .sort((a, b) => missCount(b) - missCount(a)),
)

function missCount(question: QuizQuestion) {
  return missCounts.value[question.id] ?? 0
}

function missLabel(question: QuizQuestion) {
  const count = missCount(question)
  return `Missed ${count} ${count === 1 ? 'time' : 'times'}`
}

function toggleMissedQuestions() {
  showMissed.value = !showMissed.value
  nextTick(() => (showMissed.value ? missedHeading.value : quizHeading.value)?.focus())
}

function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
  applyTheme(theme.value)
  saveTheme(theme.value)
}

function clearMissedQuestions() {
  missCounts.value = clearDmvMissCounts()
}

function startReview() {
  if (!missedQuestions.value.length) return
  reviewQuiz.value = createSession(missedQuestions.value)
  showMissed.value = false
  nextTick(() => quizHeading.value?.focus())
}

function returnToFullQuiz() {
  reviewQuiz.value = null
  nextTick(() => quizHeading.value?.focus())
}

function toggleShuffle() {
  const quiz = fullQuiz.value
  const { questions, currentIndex } = quiz
  const completed = questions.slice(0, currentIndex + 1)
  const remaining = questions.slice(currentIndex + 1)
  quiz.shuffled = !quiz.shuffled

  if (!quiz.shuffled) {
    const remainingIds = new Set(remaining.map((question) => question.id))
    quiz.questions = [
      ...completed,
      ...questionBank.questions.filter((question) => remainingIds.has(question.id)),
    ]
    return
  }

  for (let index = remaining.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1))
    ;[remaining[index], remaining[target]] = [remaining[target]!, remaining[index]!]
  }
  quiz.questions = [...completed, ...remaining]
}

function submitAnswer() {
  const quiz = session.value
  if (!quiz.selectedAnswer || quiz.submittedAnswer) return
  quiz.submittedAnswer = quiz.selectedAnswer
  if (isCorrect.value) {
    quiz.correctCount += 1
  } else {
    missCounts.value = recordDmvMiss(currentQuestion.value.id, missCounts.value)
  }
  nextTick(() => document.querySelector<HTMLElement>('.answer-result')?.focus())
}

function nextQuestion() {
  const quiz = session.value
  if (!quiz.submittedAnswer) return
  if (quiz.currentIndex === quiz.questions.length - 1) {
    quiz.finished = true
  } else {
    quiz.currentIndex += 1
    quiz.selectedAnswer = null
    quiz.submittedAnswer = null
    quiz.displayedOptions = shuffleOptions(currentQuestion.value)
  }
  nextTick(() => quizHeading.value?.focus())
}

function restart() {
  if (reviewQuiz.value) {
    startReview()
    return
  }
  fullQuiz.value = createSession([...questionBank.questions])
  nextTick(() => quizHeading.value?.focus())
}

function optionClass(key: string) {
  const { selectedAnswer, submittedAnswer } = session.value
  if (!submittedAnswer) return { selected: selectedAnswer === key }
  return {
    correct: key === currentQuestion.value.correct_answer,
    incorrect: key === submittedAnswer && key !== currentQuestion.value.correct_answer,
  }
}
</script>

<template>
  <div class="dmv-page">
    <header class="dmv-topbar">
      <p class="dmv-wordmark">
        <span class="dmv-mini-sign">CA</span>
        <span>California DMV practice</span>
      </p>
      <div class="dmv-header-actions">
        <span class="dmv-bank-count">{{ questionBank.questions.length }} questions</span>
        <button class="dmv-theme-toggle" type="button" @click="toggleTheme">
          {{ theme === 'dark' ? 'Light mode' : 'Dark mode' }}
        </button>
        <button class="dmv-missed-toggle" type="button" @click="toggleMissedQuestions">
          {{ showMissed ? 'Back to quiz' : `Missed questions (${missedQuestions.length})` }}
        </button>
      </div>
    </header>

    <main v-if="showMissed" class="dmv-missed">
      <h1 ref="missedHeading" tabindex="-1">Missed questions</h1>
      <template v-if="missedQuestions.length">
        <div class="dmv-missed-actions">
          <button class="button button--dmv-submit" type="button" @click="startReview">
            Practice missed questions
          </button>
          <button class="dmv-missed-clear" type="button" @click="clearMissedQuestions">
            Clear missed list
          </button>
        </div>
        <ol class="dmv-missed-list" role="list">
          <li v-for="question in missedQuestions" :key="question.id">
            <p class="dmv-missed-question">{{ question.question }}</p>
            <span>{{ missLabel(question) }}</span>
            <div class="dmv-missed-details">
              <p class="dmv-missed-answer">
                <strong>Correct answer:</strong>
                {{ question.correct_answer }}. {{ question.options[question.correct_answer as AnswerKey] }}
              </p>
              <p class="dmv-missed-explanation">
                <strong>Explanation:</strong> {{ question.explanation }}
              </p>
              <p class="dmv-missed-source">
                {{ question.source_section }} · p. {{ question.source_page }} ·
                California Driver’s Handbook
              </p>
            </div>
          </li>
        </ol>
      </template>
      <p v-else>Questions you answer incorrectly will appear here.</p>
    </main>

    <main v-else-if="!session.finished" class="dmv-layout">
      <aside class="dmv-progress" aria-label="Quiz progress">
        <div class="dmv-progress-number">
          <strong>{{ String(session.currentIndex + 1).padStart(2, '0') }}</strong>
          <span>/ {{ session.questions.length }}</span>
        </div>
        <div class="dmv-progress-track">
          <i :style="{ height: `${progress}%`, width: `${progress}%` }"></i>
        </div>
        <div class="dmv-score">
          <strong>{{ session.correctCount }}</strong>
          <span>correct so far</span>
        </div>
        <button
          v-if="reviewQuiz"
          class="dmv-progress-action"
          type="button"
          @click="returnToFullQuiz"
        >
          Back to full quiz
        </button>
        <button
          v-else
          class="dmv-progress-action dmv-shuffle"
          type="button"
          :disabled="session.currentIndex === session.questions.length - 1"
          :aria-pressed="fullQuiz.shuffled"
          @click="toggleShuffle"
        >
          Shuffle remaining
          <span class="dmv-shuffle-state" aria-hidden="true">{{
            fullQuiz.shuffled ? 'On' : 'Off'
          }}</span>
        </button>
        <p v-if="reviewQuiz">Reviewing missed questions</p>
        <p v-else>
          Unofficial practice based on the {{ questionBank.source }}, California Department of Motor
          Vehicles, licensed under CC BY-NC 4.0.
        </p>
      </aside>

      <section class="dmv-stage">
        <article class="dmv-question">
          <div class="dmv-question-meta">
            <span>{{ currentQuestion.category }}</span>
            <span>{{ currentQuestion.source_section }}</span>
          </div>
          <h1 ref="quizHeading" tabindex="-1">{{ currentQuestion.question }}</h1>

          <form class="dmv-options" @submit.prevent="submitAnswer">
            <fieldset :disabled="Boolean(session.submittedAnswer)">
              <legend class="sr-only">Choose one answer</legend>
              <label
                v-for="option in session.displayedOptions"
                :key="option.key"
                :class="optionClass(option.key)"
              >
                <input v-model="session.selectedAnswer" type="radio" :value="option.key" />
                <span class="option-key">{{ option.key }}</span>
                <span>{{ option.text }}</span>
                <span
                  v-if="session.submittedAnswer && option.key === currentQuestion.correct_answer"
                  class="option-mark"
                  >✓</span
                >
                <span v-else-if="option.key === session.submittedAnswer" class="option-mark"
                  >×</span
                >
                <span
                  v-else-if="!session.submittedAnswer && option.key === session.selectedAnswer"
                  class="option-selection"
                  aria-hidden="true"
                  >Selected</span
                >
              </label>
            </fieldset>
            <button
              v-if="!session.submittedAnswer"
              class="button button--dmv-submit"
              type="submit"
              :disabled="!session.selectedAnswer"
            >
              Submit answer
            </button>
          </form>

          <section
            v-if="session.submittedAnswer"
            class="answer-result"
            :class="{ 'answer-result--correct': isCorrect }"
            tabindex="-1"
            aria-live="polite"
          >
            <p class="answer-verdict">{{ isCorrect ? 'Correct' : 'Not quite' }}</p>
            <h2 v-if="!isCorrect">The correct answer is {{ currentQuestion.correct_answer }}.</h2>
            <p>{{ currentQuestion.explanation }}</p>
            <span>
              {{ currentQuestion.source_section }} · p. {{ currentQuestion.source_page }} ·
              California Driver’s Handbook
            </span>
            <span v-if="missCount(currentQuestion)">{{ missLabel(currentQuestion) }}</span>
            <button class="button button--dmv-next" type="button" @click="nextQuestion">
              {{
                session.currentIndex === session.questions.length - 1
                  ? 'See results'
                  : 'Next question'
              }}
            </button>
          </section>
        </article>
      </section>
    </main>

    <main v-else class="dmv-results">
      <span class="dmv-results-sign" aria-hidden="true">✓</span>
      <p class="context-line">{{ reviewQuiz ? 'Review complete' : 'Practice complete' }}</p>
      <h1 ref="quizHeading" tabindex="-1">
        {{ session.correctCount }} out of {{ session.questions.length }}
      </h1>
      <p>
        You answered {{ Math.round((session.correctCount / session.questions.length) * 100) }}%
        correctly.
      </p>
      <div class="dmv-results-actions">
        <button class="button button--dmv-submit" type="button" @click="restart">
          {{ reviewQuiz ? 'Practice missed questions again' : 'Practice again' }}
        </button>
        <button v-if="reviewQuiz" class="dmv-missed-toggle" type="button" @click="returnToFullQuiz">
          Back to full quiz
        </button>
      </div>
    </main>
  </div>
</template>
