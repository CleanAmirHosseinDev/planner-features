import { describe, it, expect } from 'vitest'
import type { LearningData, LearnTopicState } from '../types'
import { EMPTY_LEARNING } from '../ports/storage'
import {
  LEARN_PATHS, topicKey, getTopicState, defaultTopicState, topicScore,
  topicLearningScore, topicExecutionScore, pathProgress, overallProgress,
  reviewScore, REVIEW_SCHEDULE, nextReviewDate, registerReview, dueReviews,
  midLevelReadiness, readinessMessage, weekMinutes, totalMinutes,
  topicTasks, completedTasks,
  CRITERIA_WEIGHTS, MOCK_PASS
} from './learningEngine'

function dataWith(topics: Record<string, LearnTopicState>): LearningData {
  return { ...EMPTY_LEARNING, topics }
}

function st(p: Partial<LearnTopicState>): LearnTopicState {
  return { ...defaultTopicState(), ...p }
}

describe('learningEngine paths', () => {
  it('defines the three paths with weights 40/35/15 and the master-prompt topic lists', () => {
    expect(LEARN_PATHS.map(p => p.id)).toEqual(['dotnet', 'blockchain', 'quantum'])
    expect(LEARN_PATHS.map(p => p.weight)).toEqual([40, 35, 15])
    const dotnet = LEARN_PATHS.find(p => p.id === 'dotnet')!
    const blockchain = LEARN_PATHS.find(p => p.id === 'blockchain')!
    const quantum = LEARN_PATHS.find(p => p.id === 'quantum')!
    expect(dotnet.topics).toHaveLength(15) // ۱۵ بخش Roadmap مصاحبه
    expect(blockchain.topics).toHaveLength(20)
    expect(quantum.topics).toHaveLength(20)
    // مسیر ۱۵بخشی بدون تغییر: بخش اول و آخر همان‌هایی هستند که کاربر تعریف کرده
    expect(dotnet.topics[0].en).toBe('C# Fundamentals')
    expect(dotnet.topics[14].en).toBe('System Design')
  })

  it('getTopicState returns defaults for untouched topics', () => {
    const d = dataWith({})
    const s = getTopicState(d, 'dotnet', 'oop')
    expect(s.status).toBe('not-started')
    expect(topicScore(s)).toBe(0)
  })
})

describe('learningEngine scoring', () => {
  it('topic score uses the 25/20/20/25/10 criteria weights', () => {
    expect(CRITERIA_WEIGHTS.concept).toBe(0.25)
    expect(CRITERIA_WEIGHTS.explain).toBe(0.20)
    expect(CRITERIA_WEIGHTS.problem).toBe(0.20)
    expect(CRITERIA_WEIGHTS.practice).toBe(0.25)
    expect(CRITERIA_WEIGHTS.review).toBe(0.10)
    const s = st({ concept: 80, explain: 70, problem: 60, practice: 90, review: 50 })
    // 80*.25 + 70*.2 + 60*.2 + 90*.25 + 50*.1 = 20+14+12+22.5+5 = 73.5 → 74 (round)
    expect(topicScore(s)).toBe(74)
  })

  it('learning vs execution scores are computed separately', () => {
    const s = st({ concept: 100, explain: 100, problem: 100, practice: 0, review: 0 })
    expect(topicLearningScore(s)).toBe(100)
    expect(topicExecutionScore(s)).toBe(0)
    const s2 = st({ concept: 0, explain: 0, problem: 0, practice: 80, review: 60 })
    expect(topicLearningScore(s2)).toBe(0)
    expect(topicExecutionScore(s2)).toBe(Math.round((80 * 0.25 + 60 * 0.10) / 0.35))
  })

  it('path progress averages topics and tracks must-know completion', () => {
    const d = dataWith({
      [topicKey('dotnet', 'oop')]: st({ status: 'mastered', concept: 90, explain: 85, problem: 80, practice: 88, review: 70 }),
      [topicKey('dotnet', 'memory')]: st({ status: 'completed', concept: 70, explain: 60, problem: 65, practice: 60, review: 40 }),
      [topicKey('dotnet', 'linq')]: st({ status: 'needs-review', concept: 30, explain: 20, problem: 25, practice: 30, review: 10 })
    })
    const dotnet = LEARN_PATHS.find(p => p.id === 'dotnet')!
    const pr = pathProgress(dotnet, d)
    expect(pr.total).toBe(15)
    expect(pr.mustDone).toBe(2) // oop + memory are must and completed/mastered
    expect(pr.mastered).toBe(1)
    expect(pr.completed).toBe(1)
    expect(pr.needsReview).toBe(1)
    expect(pr.pct).toBeGreaterThan(0)
    expect(pr.pct).toBeLessThan(20) // 3 از ۱۵ مبحث ثبت شده
  })

  it('overall progress blends paths by 40/35/15 plus 10% review score', () => {
    const d = dataWith({})
    const o = overallProgress(d)
    expect(o.pct).toBe(10) // همه صفر + مرور ۱۰۰×۱۰٪
    expect(o.perPath['review']).toBe(100)

    const d2 = dataWith({
      [topicKey('dotnet', 'fundamentals')]: st({ status: 'completed', concept: 80, explain: 80, problem: 80, practice: 80, review: 80 }),
      [topicKey('dotnet', 'linq')]: st({ status: 'needs-review', concept: 10, explain: 10, problem: 10, practice: 10, review: 10 })
    })
    const o2 = overallProgress(d2)
    expect(o2.review).toBeLessThan(100) // مبحث نیازبه‌مرور امتیاز مرور را کم می‌کند
    expect(o2.pct).toBeGreaterThan(10)
    expect(o2.pct).toBeLessThan(100)
  })

  it('reviewScore drops with needs-review topics', () => {
    const d = dataWith({})
    expect(reviewScore(d)).toBe(100)
    const total = LEARN_PATHS.reduce((s, p) => s + p.topics.length, 0)
    const topics: Record<string, LearnTopicState> = {}
    for (let i = 0; i < 5; i++) {
      const p = LEARN_PATHS[Math.floor(i / 20) % 3]
      topics[topicKey(p.id, p.topics[i % p.topics.length].id)] = st({ status: 'needs-review' })
    }
    expect(reviewScore(dataWith(topics))).toBe(Math.round(100 - (5 / total) * 100))
  })
})

describe('learningEngine spaced repetition', () => {
  it('schedule is 1/3/7/14/30 days', () => {
    expect(REVIEW_SCHEDULE).toEqual([1, 3, 7, 14, 30])
    expect(nextReviewDate('2026-01-01', 0)).toBe('2026-01-02')
    expect(nextReviewDate('2026-01-01', 1)).toBe('2026-01-04')
    expect(nextReviewDate('2026-01-01', 2)).toBe('2026-01-08')
    expect(nextReviewDate('2026-01-01', 3)).toBe('2026-01-15')
    expect(nextReviewDate('2026-01-01', 4)).toBe('2026-01-31')
    expect(nextReviewDate('2026-01-01', 9)).toBe('2026-01-31') // بعد از ۳۰ ثابت می‌ماند
  })

  it('registerReview advances the count, sets the next date and clears needs-review', () => {
    const s = st({ status: 'needs-review', review: 40 })
    const r = registerReview(s, '2026-03-01')
    expect(r.reviewCount).toBe(1)
    expect(r.lastStudied).toBe('2026-03-01')
    expect(r.nextReview).toBe('2026-03-02')
    expect(r.review).toBe(50)
    expect(r.status).toBe('in-progress')
  })

  it('dueReviews returns overdue topics sorted by date', () => {
    const d = dataWith({
      [topicKey('dotnet', 'oop')]: st({ nextReview: '2026-03-01', lastStudied: '2026-02-28' }),
      [topicKey('blockchain', 'evm')]: st({ nextReview: '2026-03-05', lastStudied: '2026-03-04' }),
      [topicKey('quantum', 'qubit')]: st({ nextReview: '2026-03-20' }) // آینده
    })
    const due = dueReviews(d, '2026-03-06')
    expect(due).toHaveLength(2)
    expect(due[0].topicId).toBe('oop')
    expect(due[0].overdueDays).toBe(5)
    expect(due[1].topicId).toBe('evm')
  })
})

describe('learningEngine mid-level readiness', () => {
  it('not ready at the start; message tells the user the level', () => {
    const r = midLevelReadiness(dataWith({}))
    expect(r.ready).toBe(false)
    expect(r.level).toBe('growing')
    expect(r.mockPct).toBe(0)
    expect(r.criteria).toHaveLength(4)
    const msg = readinessMessage(r)
    expect(msg.tone).toBe('dim')
    expect(msg.text).toContain('آمادگی')
  })

  it('near-mid-level message lists what is missing', () => {
    // همهٔ مباحث را در آستانهٔ تکمیل کن تا سطح «نزدیک» فعال شود
    const dotnet = LEARN_PATHS.find(p => p.id === 'dotnet')!
    const topics: Record<string, LearnTopicState> = {}
    for (const t of dotnet.topics) {
      topics[topicKey('dotnet', t.id)] = st({
        status: t.priority === 'must' ? 'completed' : 'in-progress',
        concept: 85, explain: 80, problem: 80, practice: 85, review: 70
      })
    }
    const r = midLevelReadiness(dataWith(topics))
    expect(r.level).toBe('near')
    expect(r.ready).toBe(false)
    expect(r.mustDone).toBe(r.mustTotal)
    const msg = readinessMessage(r)
    expect(msg.tone).toBe('warn')
    expect(msg.text).toContain('Mid-Level')
  })

  it('ready when all criteria pass (progress, musts, mock >= 70, no needs-review)', () => {
    const dotnet = LEARN_PATHS.find(p => p.id === 'dotnet')!
    const topics: Record<string, LearnTopicState> = {}
    for (const t of dotnet.topics) {
      topics[topicKey('dotnet', t.id)] = st({
        status: 'mastered', concept: 90, explain: 85, problem: 85, practice: 88, review: 80
      })
    }
    const d: LearningData = {
      ...dataWith(topics),
      interviews: [{ id: 'i1', date: '2026-03-01', cto: 75, lead: 71 }]
    }
    const r = midLevelReadiness(d)
    expect(r.mockPct).toBe(73)
    expect(r.mockPct).toBeGreaterThanOrEqual(MOCK_PASS)
    expect(r.ready).toBe(true)
    expect(r.level).toBe('mid-level')
    expect(r.criteria.every(c => c.ok)).toBe(true)
    const msg = readinessMessage(r)
    expect(msg.tone).toBe('ok')
    expect(msg.text).toContain('تبریک')
  })

  it('a needs-review topic blocks readiness even with high progress', () => {
    const dotnet = LEARN_PATHS.find(p => p.id === 'dotnet')!
    const topics: Record<string, LearnTopicState> = {}
    for (const t of dotnet.topics) {
      topics[topicKey('dotnet', t.id)] = st({ status: 'mastered', concept: 90, explain: 85, problem: 85, practice: 88, review: 80 })
    }
    topics[topicKey('dotnet', 'linq')] = st({ status: 'needs-review', concept: 50, explain: 40, problem: 45, practice: 50, review: 30 })
    const d: LearningData = { ...dataWith(topics), interviews: [{ id: 'i1', date: '2026-03-01', cto: 80, lead: 80 }] }
    const r = midLevelReadiness(d)
    expect(r.ready).toBe(false)
    const reviewCrit = r.criteria.find(c => c.label.includes('مرور'))!
    expect(reviewCrit.ok).toBe(false)
  })
})

describe('learningEngine per-topic tasks', () => {
  it('every topic of every path has its own 3 practice tasks (no shared default)', () => {
    const all = new Set<string>()
    for (const p of LEARN_PATHS) {
      for (const t of p.topics) {
        const tasks = topicTasks(p.id, t.id)
        expect(tasks.length, `${p.id}:${t.id}`).toBe(3)
        for (const task of tasks) {
          expect(task.length).toBeGreaterThan(15)
          all.add(task) // تسک‌ها نباید بین مبحث‌ها تکرار شوند
        }
      }
    }
    expect(all.size).toBe(165) // ۵۵ مبحث × ۳ تسک، همه یکتا
  })

  it('topicTasks returns nothing for unknown topics', () => {
    expect(topicTasks('dotnet', 'nope')).toEqual([])
    expect(topicTasks('nope', 'oop')).toEqual([])
  })

  it('tasks are specific to each topic (LINQ tasks differ from Solidity tasks)', () => {
    const linq = topicTasks('dotnet', 'linq').join(' ')
    const solidity = topicTasks('blockchain', 'solidity').join(' ')
    expect(linq).toContain('LINQ')
    expect(solidity).toContain('ERC-20')
    expect(linq).not.toContain('ERC-20')
  })

  it('completedTasks derives done tasks from the activity log', () => {
    const tasks = topicTasks('dotnet', 'linq')
    const d: LearningData = {
      ...EMPTY_LEARNING,
      log: [
        { id: '1', date: '2026-03-02', pathId: 'dotnet', topicId: 'linq', minutes: 60, output: '', tasks: [tasks[0]], mastery: 50 },
        { id: '2', date: '2026-03-03', pathId: 'dotnet', topicId: 'linq', minutes: 30, output: '', mastery: 40 }, // بدون تسک
        { id: '3', date: '2026-03-04', pathId: 'dotnet', topicId: 'oop', minutes: 45, output: '', tasks: [topicTasks('dotnet', 'oop')[0]], mastery: 60 }
      ]
    }
    expect(completedTasks(d, 'dotnet', 'linq')).toEqual([tasks[0]])
    expect(completedTasks(d, 'dotnet', 'oop')).toHaveLength(1)
    expect(completedTasks(d, 'blockchain', 'evm')).toEqual([])
  })
})

describe('learningEngine activity log', () => {
  it('weekMinutes groups by path within the week and totalMinutes sums all', () => {
    const d: LearningData = {
      ...EMPTY_LEARNING,
      log: [
        { id: '1', date: '2026-03-02', pathId: 'dotnet', topicId: 'oop', minutes: 60, output: '', mastery: 50 },
        { id: '2', date: '2026-03-05', pathId: 'dotnet', topicId: 'linq', minutes: 30, output: '', mastery: 40 },
        { id: '3', date: '2026-03-09', pathId: 'blockchain', topicId: 'evm', minutes: 45, output: '', mastery: 30 }, // بیرون از بازه
        { id: '4', date: '2026-03-01', pathId: 'quantum', topicId: 'qubit', minutes: 20, output: '', mastery: 20 }  // قبل از بازه
      ]
    }
    const wk = weekMinutes(d, '2026-03-02') // بازهٔ [2026-03-02, 2026-03-08]
    expect(wk['dotnet']).toBe(90)
    expect(wk['blockchain']).toBeUndefined()
    expect(wk['quantum']).toBeUndefined()
    expect(totalMinutes(d)).toBe(155)
  })
})