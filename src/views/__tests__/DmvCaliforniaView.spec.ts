import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import DmvCaliforniaView from '@/views/DmvCaliforniaView.vue'
import questionBank from '@/data/californiaDmvQuestions.json'
import { DMV_MISSES_STORAGE_KEY } from '@/services/dmvPractice'

describe('California DMV practice', () => {
  beforeEach(() => localStorage.removeItem(DMV_MISSES_STORAGE_KEY))
  afterEach(() => vi.restoreAllMocks())

  it('shows the size of the 200-question bank', () => {
    const wrapper = mount(DmvCaliforniaView)

    expect(questionBank.questions).toHaveLength(200)
    expect(questionBank.question_count).toBe(questionBank.questions.length)
    expect(wrapper.get('.dmv-bank-count').text()).toBe('200 questions')
    expect(wrapper.get('.dmv-progress-number').text()).toContain('/ 200')
  })

  it('has unique questions with one keyed choice, an explanation, and a handbook reference', () => {
    const { questions } = questionBank

    expect(new Set(questions.map(({ id }) => id)).size).toBe(questions.length)
    expect(new Set(questions.map(({ question }) => question)).size).toBe(questions.length)

    for (const question of questions) {
      const choices = Object.values(question.options)
      expect(Object.keys(question.options)).toEqual(['A', 'B', 'C', 'D'])
      expect(new Set(choices).size).toBe(4)
      expect(choices.every((choice) => choice.trim().length > 0)).toBe(true)
      expect(question.options).toHaveProperty(question.correct_answer)
      expect(question.explanation.trim()).not.toBe('')
      expect(question.source_section).toMatch(/^Section \d+$/)
      expect(question.source_page).toBeGreaterThan(0)
    }
  })

  it('marks only the selected choice before submission and replaces it with answer feedback', async () => {
    const wrapper = mount(DmvCaliforniaView)

    expect(wrapper.find('.option-selection').exists()).toBe(false)
    await wrapper.get('input[value="B"]').setValue(true)
    expect(wrapper.findAll('label.selected')).toHaveLength(1)
    expect(wrapper.get('label.selected .option-selection').text()).toBe('Selected')
    await wrapper.get('input[value="A"]').setValue(true)
    expect(wrapper.findAll('label.selected')).toHaveLength(1)
    expect(wrapper.get('label.selected input').attributes('value')).toBe('A')
    expect(wrapper.find('label.correct').exists()).toBe(false)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.find('label.selected').exists()).toBe(false)
    expect(wrapper.find('.option-selection').exists()).toBe(false)
    expect(wrapper.findAll('label.incorrect')).toHaveLength(1)
    expect(wrapper.findAll('label.correct')).toHaveLength(1)
    await wrapper.get('.button--dmv-next').trigger('click')
    expect(wrapper.find('.option-selection').exists()).toBe(false)
  })

  it('reveals whether a submitted answer is correct before advancing', async () => {
    const wrapper = mount(DmvCaliforniaView)

    const submit = wrapper.get('button[type="submit"]')
    expect(submit.attributes('disabled')).toBeDefined()

    await wrapper.get('input[value="A"]').setValue(true)
    await submit.trigger('submit')

    expect(wrapper.get('.answer-result').text()).toContain('Not quite')
    expect(wrapper.get('.answer-result').text()).toContain('correct answer is B')
    expect(wrapper.get('.answer-result').text()).toContain('Section 1 · p. 1')
    expect(wrapper.findAll('.dmv-options label.correct')).toHaveLength(1)
    expect(wrapper.findAll('.dmv-options label.incorrect')).toHaveLength(1)

    await wrapper.get('.button--dmv-next').trigger('click')
    expect(wrapper.get('.dmv-progress-number').text()).toContain('02')
    expect(wrapper.find('.answer-result').exists()).toBe(false)
  })

  it('toggles the order of upcoming questions without changing the current question', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const wrapper = mount(DmvCaliforniaView)
    const firstQuestion = wrapper.get('.dmv-question h1').text()

    const shuffle = wrapper.get('.dmv-shuffle')
    expect(shuffle.attributes('aria-pressed')).toBe('false')
    await shuffle.trigger('click')
    expect(shuffle.attributes('aria-pressed')).toBe('true')
    expect(shuffle.get('.dmv-shuffle-state').text()).toBe('On')
    expect(wrapper.get('.dmv-question h1').text()).toBe(firstQuestion)

    await wrapper.get('input[value="B"]').setValue(true)
    await wrapper.get('form').trigger('submit')
    await wrapper.get('.button--dmv-next').trigger('click')
    const shuffledQuestion = wrapper.get('.dmv-question h1').text()
    expect(shuffledQuestion).not.toBe(questionBank.questions[1]?.question)

    await shuffle.trigger('click')
    expect(shuffle.attributes('aria-pressed')).toBe('false')
    expect(shuffle.get('.dmv-shuffle-state').text()).toBe('Off')
    expect(wrapper.get('.dmv-question h1').text()).toBe(shuffledQuestion)
    await wrapper.get('input[value="B"]').setValue(true)
    await wrapper.get('form').trigger('submit')
    await wrapper.get('.button--dmv-next').trigger('click')
    expect(wrapper.get('.dmv-question h1').text()).toBe(questionBank.questions[1]?.question)
  })

  it('randomizes answer display order while preserving the correct answer key', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const wrapper = mount(DmvCaliforniaView)

    const displayedKeys = wrapper.findAll('.option-key').map((option) => option.text())
    expect(displayedKeys).not.toEqual(['A', 'B', 'C', 'D'])

    await wrapper.get('input[value="B"]').setValue(true)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('.answer-result').text()).toContain('Correct')
    expect(wrapper.findAll('.dmv-options label.correct')).toHaveLength(1)
  })

  it('scores a full practice session and starts over from the first question', async () => {
    const wrapper = mount(DmvCaliforniaView)

    for (const question of questionBank.questions) {
      expect(wrapper.get('h1').text()).toBe(question.question)
      await wrapper.get(`input[value="${question.correct_answer}"]`).setValue(true)
      await wrapper.get('form').trigger('submit')
      await wrapper.get('.button--dmv-next').trigger('click')
    }

    expect(wrapper.get('.dmv-results h1').text()).toBe('200 out of 200')

    await wrapper.get('.dmv-results button').trigger('click')
    expect(wrapper.get('.dmv-progress-number strong').text()).toBe('01')
    expect(wrapper.get('.dmv-score strong').text()).toBe('0')
  })

  it('keeps missed counts across visits and practices the most missed questions first', async () => {
    const first = questionBank.questions[0]!
    const second = questionBank.questions[1]!
    const wrapper = mount(DmvCaliforniaView)

    await wrapper.get('.dmv-missed-toggle').trigger('click')
    expect(wrapper.get('.dmv-missed').text()).toContain('Questions you answer incorrectly')
    await wrapper.get('.dmv-missed-toggle').trigger('click')

    await wrapper.get('input[value="A"]').setValue(true)
    await wrapper.get('form').trigger('submit')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('.answer-result').text()).toContain('Missed 1 time')
    await wrapper.get('.button--dmv-next').trigger('click')

    const wrongAnswer = Object.keys(second.options).find((key) => key !== second.correct_answer)
    await wrapper.get(`input[value="${wrongAnswer}"]`).setValue(true)
    await wrapper.get('form').trigger('submit')
    await wrapper.get('.dmv-missed-toggle').trigger('click')
    expect(wrapper.findAll('.dmv-missed-list li')).toHaveLength(2)
    await wrapper.get('.dmv-missed .button').trigger('click')
    expect(wrapper.get('h1').text()).toBe(first.question)
    expect(wrapper.get('.dmv-progress-number').text()).toContain('/ 2')

    await wrapper.get(`input[value="${first.correct_answer}"]`).setValue(true)
    await wrapper.get('form').trigger('submit')
    await wrapper.get('.button--dmv-next').trigger('click')
    await wrapper.get(`input[value="${wrongAnswer}"]`).setValue(true)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('.answer-result').text()).toContain('Missed 2 times')
    await wrapper.get('.button--dmv-next').trigger('click')
    expect(wrapper.get('h1').text()).toBe('1 out of 2')

    await wrapper.get('.dmv-results .dmv-missed-toggle').trigger('click')
    expect(wrapper.get('h1').text()).toBe(second.question)
    expect(wrapper.get('.dmv-progress-number').text()).toContain('/ 200')
    expect(wrapper.get('.answer-result').text()).toContain('Not quite')
    wrapper.unmount()

    const reopened = mount(DmvCaliforniaView)
    await reopened.get('.dmv-missed-toggle').trigger('click')
    const missed = reopened.findAll('.dmv-missed-list li')
    expect(missed.map((item) => item.get('p').text())).toEqual([second.question, first.question])
    expect(missed.map((item) => item.get('span').text())).toEqual([
      'Missed 2 times',
      'Missed 1 time',
    ])
    for (const [index, question] of [second, first].entries()) {
      const item = missed[index]!
      const correctText = question.options[question.correct_answer as keyof typeof question.options]
      expect(item.get('.dmv-missed-answer').text()).toContain(
        `${question.correct_answer}. ${correctText}`,
      )
      expect(item.get('.dmv-missed-explanation').text()).toContain(question.explanation)
      expect(item.get('.dmv-missed-source').text()).toContain(
        `${question.source_section} · p. ${question.source_page}`,
      )
    }
    await reopened.get('.dmv-missed .button').trigger('click')
    expect(reopened.get('h1').text()).toBe(second.question)
    expect(reopened.find('.dmv-missed-details').exists()).toBe(false)
    expect(reopened.find('.answer-result').exists()).toBe(false)
  })

  it('keeps tracking for the current visit if saving to browser storage fails', async () => {
    localStorage.setItem(DMV_MISSES_STORAGE_KEY, '{broken')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage unavailable')
    })
    const wrapper = mount(DmvCaliforniaView)

    await wrapper.get('input[value="A"]').setValue(true)
    await wrapper.get('form').trigger('submit')
    await wrapper.get('.dmv-missed-toggle').trigger('click')
    expect(wrapper.get('.dmv-missed-list li').text()).toContain('Missed 1 time')
  })

  it('clears all missed counts from the missed-questions view', async () => {
    const wrapper = mount(DmvCaliforniaView)

    await wrapper.get('input[value="A"]').setValue(true)
    await wrapper.get('form').trigger('submit')
    await wrapper.get('.button--dmv-next').trigger('click')

    await wrapper.get('.dmv-missed-toggle').trigger('click')
    expect(wrapper.findAll('.dmv-missed-list li')).toHaveLength(1)

    await wrapper.get('.dmv-missed-clear').trigger('click')
    expect(wrapper.find('.dmv-missed-list').exists()).toBe(false)
    expect(wrapper.get('.dmv-missed').text()).toContain('Questions you answer incorrectly')
    expect(JSON.parse(localStorage.getItem(DMV_MISSES_STORAGE_KEY) ?? '{}')).toEqual({})

    await wrapper.get('.dmv-missed-toggle').trigger('click')
    expect(wrapper.get('.dmv-missed-toggle').text()).toBe('Missed questions (0)')
    await wrapper.get('input[value="A"]').setValue(true)
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('.answer-result').text()).toContain('Missed 1 time')
  })
})
