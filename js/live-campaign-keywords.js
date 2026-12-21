/* Deterministic local ideas from the saved listing. No ranking or search-volume claims. */
(function () {
    'use strict';
    var stop = new Set((
        // Russian pronouns, prepositions, particles, conjunctions, filler & store boilerplate
        'и в во на по за из к ко с со у о об обо от до для без при про или либо а но не ни ли бы же то ' +
        'это эта эти этот это то тот та те того этому тем тех том тут здесь там куда откуда где когда ' +
        'если чем как что чтобы чтоб потому поэтому пока хотя ведь даже уж уже еще ещё также только лишь ' +
        'мы вы ты я он она оно они меня мне нас нам вас вам его её ее их им ими себя себе свой своя свои ' +
        'мой моя мои твой твоя твои наш наша наше наши ваш ваша ваше ваши какой какая какие любой любая ' +
        'весь вся все всё всех всем всеми один одна одно есть быть был была было были будет будут может ' +
        'можно нужно надо очень более менее сам сама сами самый просто сразу теперь тогда потом около ' +
        'через после перед между среди над под около более менее ' +
        'приложение приложения приложении приложением приложений программа программы сервис сервиса ' +
        'скачать бесплатно установить версия обновление официальный телефон смартфон android андроид google play ' +
        // English stopwords & store boilerplate
        'the a an and or of to for in on at by with without from is are be been being am was were it its ' +
        'your you yours we our ours us me my mine they them their theirs he him his she her hers ' +
        'this that these those who whom which what where when why how if then else than as all any both ' +
        'each few more most other some such no nor not only own same so too very just also into over after ' +
        'before between under above again out up down off about through during against ' +
        'can could will would shall should may might must do does did have has had get got make use using used ' +
        'app apps application applications free best new download install update version android ios os apk ' +
        'phone mobile device google play store official now easy simple fast'
    ).split(/\s+/));

    var noiseShort = new Set(['os','ui','ux','id','ok','tv','hd','4k','ad','pc','vs','ru','en','de','fr','es','it','uk','us','vk','tg']);

    function clean(value) {
        return String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ');
    }
    function identity(value) {
        return clean(value).toLocaleLowerCase().replace(/ё/g, 'е');
    }
    function text(value) {
        return String(value || '')
            .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
            .replace(/https?:\/\/\S+/gi, ' ')
            .replace(/<[^>]*>/g, ' ')
            .replace(/&(?:nbsp|amp|quot|lt|gt|apos|#\d+|#x[0-9a-f]+);/gi, ' ');
    }
    function isNoiseWord(word) {
        if (!word) return true;
        var norm = word.replace(/ё/g, 'е');
        if (stop.has(word) || stop.has(norm)) return true;
        if (/^\d+$/.test(word)) return true;
        if (word.length < 2) return true;
        if (word.length === 2 && (noiseShort.has(norm) || !/[а-яa-z]/i.test(norm))) return true;
        return false;
    }
    function suggest(market) {
        market = market || {};
        var scores = new Map();
        [[market.title, 30], [market.summary, 12], [market.description, 1]].forEach(function (part) {
            text(part[0]).slice(0, 18000).split(/[.!?;:\n\r•·|]+/).forEach(function (sentence) {
                var tokens = (sentence.toLocaleLowerCase().match(/[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu) || []);
                var run = [];
                tokens.forEach(function (word) {
                    if (isNoiseWord(word)) { run = []; return; }
                    run.push(word);
                    if (run.length > 3) run.shift();
                    for (var n = 1; n <= run.length; n++) {
                        var slice = run.slice(-n);
                        // Standalone single words must be at least 3 chars to avoid stray 2-letter fragments.
                        if (n === 1 && slice[0].length < 3) continue;
                        var phrase = slice.join(' ');
                        if (phrase.length > 80) continue;
                        scores.set(phrase, (scores.get(phrase) || 0) + part[1] * (n === 1 ? 1 : n === 2 ? 1.5 : 1.3));
                    }
                });
            });
        });
        var seen = new Set();
        return Array.from(scores)
            .sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0]); })
            .map(function (row) { return row[0]; })
            .filter(function (phrase) {
                var key = identity(phrase);
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            })
            .slice(0, 24);
    }
    window.LiveCampaignKeywords = { clean: clean, identity: identity, suggest: suggest };
})();
