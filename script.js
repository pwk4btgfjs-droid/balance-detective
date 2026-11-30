'use strict';

// 1. Настройки и состояние игры
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const screens = $$('.screen');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const scores = [null, null, null];
let scoreFrame = 0;

const cases = [
    {
        id: 1,
        answers: [
            { name: 'case1-type', correct: 'advance', text: 'Полученный аванс', why: 'В выписке указана предоплата, а заказ еще в работе.' },
            { name: 'case1-revenue', correct: 0, text: '0 ₽', why: 'На 20 января продукция еще не передана.' }
        ]
    },
    {
        id: 2,
        answers: [
            { name: 'case2-cost', correct: 42800, text: '42 800 ₽', why: '3 × 11 400 + 8 600 = 42 800 ₽.' },
            { name: 'case2-stock', correct: 57200, text: '57 200 ₽', why: '2 × 11 400 + 4 × 8 600 = 57 200 ₽.' }
        ]
    },
    {
        id: 3,
        answers: [
            { name: 'case3-action', correct: 'recognize', text: 'Признать выручку при передаче', why: 'Накладная подтверждает передачу 10 февраля. Аванс нужно зачесть.' },
            { name: 'case3-profit', correct: 80000, text: '80 000 ₽', why: '120 000 − 40 000 = 80 000 ₽ валовой прибыли.' }
        ]
    }
];

// 2. Универсальная анимация появления
function reveal(element, delay = 0, distance = 18) {
    if (!element || motion.matches || !element.animate) return;
    element.animate(
        [
            { opacity: 0, transform: `translateY(${distance}px)` },
            { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: 550, delay, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }
    );
}

const revealSelector = '.hero, .story-section, .game-stats, .rules-section, .cases-preview, .start-section, .case-situation, .accounting-record, .evidence-section, .task-section, .score-section, .timeline-section, .final-report, .knowledge-section, .discussion-section, .final-message';
const revealed = new WeakSet();
const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            observer.unobserve(entry.target);
            revealed.add(entry.target);
            reveal(entry.target);
        }
    });
}, { threshold: 0.08 }) : null;

function observeScreen(screen) {
    $$(revealSelector, screen).forEach(block => {
        if (!revealed.has(block)) {
            if (observer) observer.observe(block);
            else { revealed.add(block); reveal(block); }
        }
    });
}

// 3. Переключение экранов
function showScreen(id, focus = true) {
    const target = document.getElementById(id);
    if (!target || !target.classList.contains('screen')) return;

    screens.forEach(screen => {
        const active = screen === target;
        screen.hidden = !active;
        screen.classList.toggle('active', active);
    });

    window.scrollTo({ top: 0, behavior: 'instant' });
    const heading = $('h1', target);
    if (focus && heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
    }
    reveal(target, 0, 10);
    observeScreen(target);
}

// 4. Интерактивные документы
$$('.evidence-card, .discussion-answer').forEach(card => {
    card.addEventListener('toggle', () => {
        const toggle = $('.document-toggle', card);
        if (toggle) toggle.textContent = card.open ? '−' : '+';
        if (card.open) reveal($('.document-content', card) || $('p', card), 0, 8);
    });
});

function highlightEvidence(id) {
    const screen = document.getElementById(`case-${id}`);
    $$('.evidence-card', screen).forEach(card => { card.open = true; });
    $$('.evidence-fact', screen).forEach(fact => {
        fact.classList.add('is-highlighted');
        if (!motion.matches && fact.animate) {
            fact.animate([{ backgroundColor: 'rgba(201,171,114,.35)' }, { backgroundColor: 'transparent' }], { duration: 1100 });
        }
    });
}

// 5. Проверка ответов и пояснения
function showFeedback(id, index, correct, answer, value) {
    const field = document.getElementById(`case${id}-feedback-${index + 1}`);
    field.classList.remove('correct', 'incorrect');
    field.classList.add(correct ? 'correct' : 'incorrect');

    const averageHint = id === 2 && !correct &&
        ((index === 0 && value === 40000) || (index === 1 && value === 60000));
    field.textContent = (correct ? '✓ Верно. ' : `✕ Неверно. Правильный ответ: ${answer.text}. `) +
        answer.why + (averageHint ? ' Средняя стоимость здесь не применяется: учет ведется по номерам камней.' : '');
    reveal(field, 0, 5);
}

function checkCase(event, config) {
    event.preventDefault();
    const form = event.currentTarget;
    const id = config.id;
    if (scores[id - 1] !== null || !form.reportValidity()) return;

    const data = new FormData(form);
    let points = 0;

    config.answers.forEach((answer, index) => {
        const raw = data.get(answer.name);
        const value = typeof answer.correct === 'number' ? Number(raw) : raw;
        const correct = value === answer.correct;
        if (correct) points++;
        showFeedback(id, index, correct, answer, value);
    });

    scores[id - 1] = points;
    $$('input, button[type="submit"]', form).forEach(el => { el.disabled = true; });
    $('.check-button', form).textContent = `Проверено: ${points} из 2`;

    highlightEvidence(id);
    const result = document.getElementById(`result-case-${id}`);
    result.hidden = false;
    reveal(result);

    if (id === 2) {
        $$('.stone', result).forEach((stone, index) => reveal(stone, index * 65, 12));
        $$('.sold-value, .remaining-value', result).forEach(bar => {
            if (!motion.matches && bar.animate) {
                bar.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 750, easing: 'ease-out' });
            }
        });
    }

    // Не прокручиваем сразу мимо пояснений к двум ответам.
    const firstFeedback = $$('.field-feedback', form)[0];
    firstFeedback.tabIndex = -1;
    firstFeedback.focus({ preventScroll: true });
    firstFeedback.scrollIntoView({ behavior: motion.matches ? 'instant' : 'smooth', block: 'center' });
}

cases.forEach(config => {
    document.getElementById(`form-case-${config.id}`).addEventListener('submit', event => checkCase(event, config));
});

// 6. Итоговый результат
function animateScore(total) {
    cancelAnimationFrame(scoreFrame);
    const element = $('#score-value');
    if (motion.matches || total === 0) { element.textContent = total; return; }
    const start = performance.now();
    function tick(now) {
        const progress = Math.min((now - start) / 650, 1);
        element.textContent = Math.floor(total * progress);
        if (progress < 1) scoreFrame = requestAnimationFrame(tick);
    }
    scoreFrame = requestAnimationFrame(tick);
}

function showFinal() {
    if (scores.some(score => score === null)) return;
    const total = scores.reduce((sum, score) => sum + score, 0);
    scores.forEach((score, index) => {
        $(`#score-case-${index + 1}`).textContent = `${score} / 2`;
    });

    $('#score-title').textContent = total === 6 ? 'Безупречное заключение' : total >= 4 ? 'Хорошая работа' : 'Материалы дела изучены';
    $('#score-description').textContent = total === 6 ? 'Все шесть ответов верны.' : total >= 4 ? 'Большинство ответов верны. Повторите разбор ошибок.' : 'Вернитесь к объяснениям и попробуйте пройти расследование еще раз.';
    $('#score-value').textContent = '0';
    showScreen('final-screen');
    animateScore(total);
    $$('.score-item, .knowledge-card').forEach((card, index) => reveal(card, index * 70, 10));
}

// 7. Навигация
$('#start-game').addEventListener('click', () => showScreen('case-1'));
$$('.next-button').forEach(button => {
    button.addEventListener('click', () => {
        const currentId = Number(button.closest('.case-screen').id.replace('case-', ''));
        if (scores[currentId - 1] === null) return;
        if (button.dataset.next === 'final-screen') showFinal();
        else showScreen(button.dataset.next);
    });
});

// 8. Parallax декоративного кристалла
const hero = $('.hero');
const diamond = $('.diamond');
if (hero && diamond) {
    hero.addEventListener('pointermove', event => {
        if (motion.matches || event.pointerType !== 'mouse') return;
        const rect = hero.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        diamond.style.transform = `perspective(700px) translate(${x * 18}px, ${y * 14}px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`;
    });
    hero.addEventListener('pointerleave', () => { diamond.style.transform = ''; });
    motion.addEventListener?.('change', () => { diamond.style.transform = ''; });
}

// 9. Повторное прохождение
function restartGame() {
    cancelAnimationFrame(scoreFrame);
    scores.fill(null);
    $$('.case-form').forEach(form => {
        form.reset();
        $$('input, button[type="submit"]', form).forEach(el => { el.disabled = false; });
        $('.check-button', form).textContent = 'Проверить заключение →';
    });
    $$('.field-feedback').forEach(field => {
        field.textContent = '';
        field.classList.remove('correct', 'incorrect');
    });
    $$('.analysis-panel').forEach(panel => { panel.hidden = true; });
    $$('.evidence-card, .discussion-answer').forEach(card => { card.open = false; });
    $$('.is-highlighted').forEach(fact => fact.classList.remove('is-highlighted'));
    $('#score-value').textContent = '0';
    $('#score-title').textContent = '';
    $('#score-description').textContent = '';
    scores.forEach((_, index) => { $(`#score-case-${index + 1}`).textContent = '0 / 2'; });
    screens.forEach(screen => $$(revealSelector, screen).forEach(block => revealed.delete(block)));
    showScreen('intro-screen');
}

$('#restart-game').addEventListener('click', restartGame);
showScreen('intro-screen', false);
