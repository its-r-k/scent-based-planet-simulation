const Mind = (() => {
    const N = (n) => ({ n }), PL = (n) => ({ n, pl: 1 }), I = { n: 'I' };
    // q: how they put it to you. y/n: how they say it when they believe it or do not. from: the year it first makes sense.
    const T = [
        { k: 'strangers', from: 0, q: 'Should a stranger be let in before anyone has smelled them?', y: 'You let a stranger in first and smell them after.', n: 'Nobody comes through my door unsmelled.', cy: { s: N('stranger'), v: 'come' }, cn: { s: N('stranger'), v: 'come', neg: 1 }, m: /stranger|foreign|guest/ },
        { k: 'the dead', from: 0, q: 'Can the dead still smell us?', y: 'The dead can smell us. I would be careful what you cook.', n: 'The dead smell nothing. That is what dead is.', cy: { s: PL('dead'), v: 'know' }, cn: { s: PL('dead'), v: 'know', neg: 1 }, m: /dead|death|ghost|die/ },
        { k: 'the first breath', from: 0, q: 'Did somebody breathe this world out, or did it just start?', yes: 'Somebody did', no: 'It just started', y: 'Somebody breathed all this out. You do not get cedar by accident.', n: 'Nobody made this. It just started, like mould.', cy: { s: N('god'), v: 'give', o: N('breath'), t: 'past' }, cn: { s: N('god'), v: 'be', neg: 1 }, m: /god|made the world|creat|maker/ },
        { k: 'the old days', from: 300, q: 'Was it better before?', y: 'It was better before. Everything was closer to your face.', n: 'People who miss the old days never had to sleep in them.', cy: { s: PL('father'), v: 'know' }, cn: { s: PL('father'), v: 'know', neg: 1 }, m: /better before|old days|past/ },
        { k: 'war', from: 300, q: 'Is a war ever worth it?', y: 'Some wars have to be fought, or you wake up breathing somebody else’s smoke.', n: 'No war was ever worth the smell of it.', cy: { s: PL('friend'), v: 'kill' }, cn: { s: PL('friend'), v: 'kill', neg: 1 }, m: /war|fight/ },
        { k: 'cities', from: 1300, q: 'Would you rather live in a crowd or on a hill?', yes: 'In a crowd', no: 'On a hill', y: 'Give me a crowd. A thousand kitchens at once.', n: 'A crowd is one smell. On a hill you can tell things apart.', cy: { s: I, v: 'love', o: N('market') }, cn: { s: I, v: 'love', o: N('mountain') }, m: /city|cities|crowd|village/ },
        { k: 'jars', from: 2003, q: 'If you had one jar of something that is gone, would you open it?', yes: 'I would open it', no: 'I would keep it shut', y: 'A jar you never open is only a pot.', n: 'You keep it shut. Opened is gone.', cy: { s: I, v: 'open', o: N('jar') }, cn: { s: I, v: 'keep', o: N('jar') }, m: /jar|open it|keep it/ },
        { k: 'rulers', from: 2184, q: 'Would we manage without anyone in charge?', y: 'We would manage without rulers. We manage in spite of them now.', n: 'Somebody has to be in charge, or the loudest person is.', cy: { s: N('king'), v: 'go' }, cn: { s: N('king'), v: 'build', o: N('road') }, m: /king|ruler|charge|government/ },
        { k: 'counterfeits', from: 9032, q: 'If a false cedar smells the same, is it cedar?', y: 'If it smells of cedar, it is cedar. Your nose cannot read a receipt.', n: 'A false cedar is a lie, however good it smells.', cy: { s: N('cedar'), v: 'be', o: N('cedar') }, cn: { s: N('cedar'), v: 'be', neg: 1 }, m: /fake|false|counterfeit|real thing/ },
        { k: 'the radio', from: 9766, q: 'The voices with no smell: is anybody really there?', y: 'There is somebody in the radio. Nobody goes to that much trouble to be nothing.', n: 'The radio is weather that learned to talk.', cy: { s: PL('stranger'), v: 'speak' }, cn: { s: N('storm'), v: 'speak' }, m: /radio|voice|anybody there/ },
        { k: 'the counting programs', from: 10000, q: 'When a program gets the right answer, does it know it?', y: 'The programs know things. Not much, but they know it.', n: 'A program knows its answer the way a stone knows downhill.', cy: { s: N('stone'), v: 'know' }, cn: { s: N('stone'), v: 'know', neg: 1 }, m: /program|machine|computer|think/ },
        { k: 'choosing a scent', from: 300, q: 'Should a child choose their own scent, or be given one?', yes: 'Choose their own', no: 'Be given one', y: 'Let the child choose. It is the child who has to wear it.', n: 'You are given your scent. That is what makes it yours.', cy: { s: N('child'), v: 'know' }, cn: { s: N('mother'), v: 'give', o: N('scent') }, m: /child|kid|choose/ }
    ];
    // beliefs that lean on one another: [a, b, +1 agree / -1 pull apart]
    const LEAN = [[0, 9, 1], [1, 2, 1], [1, 9, 1], [3, 11, -1], [3, 6, -1], [4, 7, -1], [0, 4, -1], [5, 8, 1], [8, 10, 1], [9, 10, 1], [2, 8, -1], [7, 11, 1], [3, 8, -1], [0, 5, 1]];
    const GOAL = [['walk upwind until I find where the smell of this street begins', 12, 'I walked upwind until the smell began. It was a man boiling glue.', { s: I, v: 'go', o: N('upwind') }, 2],
        ['write down every smell between my door and the market', 9, 'I finished my list of smells. Two hundred and six. Someone has already corrected it.', { s: I, v: 'build', o: N('law') }, 2],
        ['make peace with my brother', 14, 'My brother and I shared a jar. Neither of us said the thing.', { s: I, v: 'give', o: N('jar') }, 1],
        ['find out what my grandmother kept in the blue jar', 10, 'I opened the blue jar. It was rain, from a year nobody remembers.', { s: I, v: 'open', o: N('jar') }, 2],
        ['build a house with the kitchen on the right side of the wind', 16, 'The house is up. The kitchen is on the wrong side of the wind after all.', { s: I, v: 'build', o: N('house') }, 3],
        ['learn to sing the long song without breathing in', 8, 'I sang the long song on one breath. I sat down for a while afterwards.', { s: I, v: 'know', o: N('song') }, 3],
        ['learn enough of another tongue to be rude in it', 11, 'I was rude in another tongue today. They laughed. I think I called him a bridge.', { s: I, v: 'speak', o: N('stranger') }, 1],
        ['go one whole day without smelling anything on purpose', 6, 'I went a whole day without smelling on purpose. It was like being a wall.', { s: I, v: 'sniff', neg: 1 }, 0],
        ['plant something that will not flower until I am dead', 7, 'It is planted. I will never know if I was right.', { s: I, v: 'give', o: N('seed') }, 3]];
    const cl = (x, a, b) => Math.max(a, Math.min(b, x)), r2 = (x) => Math.round(x * 100) / 100;
    // a new mind, or one that takes after somebody
    function make(r, y, from) {
        const j = (v) => cl(v + (r() - .5) * .36, .03, .97), m = { tr: from ? from.tr.map(j) : [r(), r(), r(), r()].map(r2), need: [r(), r(), r(), r()].map(r2), w: from ? from.w.map(v => r2(cl(v + (r() - .5) * .3, .3, 2.5))) : [1, 1, 1, 1], op: {}, goal: [-1, 0], done: 0, mem: [], you: { n: 0, tr: .35 } };
        T.forEach((t, i) => { if (t.from > y)
            return; const p = from && from.op[i]; m.op[i] = p && r() < .7 ? [r2(cl(p[0] * .7 + (r() - .5) * .8, -1, 1)), r2(.15 + r() * .25)] : [r2(r() * 2 - 1), r2(.08 + r() * .4)]; });
        m.tr = m.tr.map(r2);
        aim(m, r);
        return m;
    }
    function aim(m, r) { const w = GOAL.map((g, i) => i === m.goal[0] ? 0 : .25 + [m.tr[2] * .6, m.tr[1], m.tr[0], m.tr[3]][g[4]]); let x = r() * w.reduce((a, b) => a + b), i = 0; while ((x -= w[i]) > 0)
        i++; m.goal = [i, 0]; }
    function keep(m, t, k, x, o) { m.mem.push({ t, k, x, ...o }); if (m.mem.length > 14) {
        const i = m.mem.findIndex(q => q.k !== 'you' && q.k !== 'turn');
        m.mem.splice(i < 0 ? 0 : i, 1);
    } }
    const side = (i, v) => v >= 0 ? T[i].y : T[i].n;
    // somebody argues for v on topic i. Close views pull together; far ones push a stubborn person further away
    function sway(m, i, v, force, t, who) {
        const o = m.op[i] = m.op[i] || [0, .05], was = o[0], d = v - was, open = (1 - m.tr[2] * .75) * (1 - o[1] * .6), gap = Math.abs(d);
        if (gap > 1.15 && m.tr[2] > .6 && force < .8) {
            o[0] = cl(was - Math.sign(d) * .06, -1, 1);
            o[1] = cl(o[1] + .06, 0, 1);
            keep(m, t, 'row', i, { who });
            o[0] = r2(o[0]);
            o[1] = r2(o[1]);
            return 'row';
        }
        o[0] = r2(cl(was + d * force * open, -1, 1));
        o[1] = r2(cl(o[1] + (gap < .5 ? .07 : -.05), .03, 1));
        if (was * o[0] < 0 && Math.abs(o[0]) > .04) {
            keep(m, t, 'turn', i, { who });
            return 'turn';
        }
        return gap < .6 ? 'agree' : 'think';
    }
    // weighing one belief against the others, alone
    function ponder(m, r, t) {
        const ks = Object.keys(m.op).map(Number);
        if (!ks.length)
            return null;
        ks.sort((a, b) => m.op[a][1] - m.op[b][1]);
        const i = ks[Math.floor(r() * Math.min(4, ks.length))];
        let pull = 0, best = null, bw = 0;
        for (const [a, b, s] of LEAN) {
            const j = a === i ? b : b === i ? a : -1;
            if (j < 0 || !m.op[j])
                continue;
            const p = m.op[j][0] * m.op[j][1] * s;
            pull += p;
            if (Math.abs(p) > bw) {
                bw = Math.abs(p);
                best = j;
            }
        }
        const o = m.op[i], was = o[0];
        o[0] = r2(cl(was + cl(pull, -1, 1) * .22 + (r() - .5) * .16 * (1 - o[1]), -1, 1));
        o[1] = r2(cl(o[1] + .05 + m.tr[0] * .04, 0, 1));
        m.on = i;
        if (best != null)
            m.why = { ...(m.why || {}), [i]: best };
        if (was * o[0] < 0) {
            keep(m, t, 'turn', i, { alone: 1, by: best });
            return i;
        }
        return null;
    }
    // one step of living: the loudest need wins, and what pays off is wanted more next time
    function step(m, r, t, o) {
        m.need = m.need.map((n, i) => r2(cl(n + .05 + [.03, m.tr[1] * .09, m.tr[0] * .09, m.tr[3] * .08][i], 0, 1.6)));
        const s = m.need.map((n, i) => n * m.w[i] + r() * .25), a = s.indexOf(Math.max(...s));
        let pay = 0, ev = null;
        if (a === 0)
            pay = .3;
        else if (a === 1)
            pay = o ? .5 + r() * .5 : .05;
        else if (a === 2) {
            const i = ponder(m, r, t);
            pay = .3 + r() * .4;
            if (i != null)
                ev = { k: 'turn', i };
        }
        else {
            const g = m.goal;
            g[1] += r() < .35 + m.tr[3] * .5 ? 1 : 0;
            pay = r() * .6;
            if (g[1] >= GOAL[g[0]][1]) {
                keep(m, t, 'did', g[0]);
                ev = { k: 'did', i: g[0] };
                m.done++;
                aim(m, r);
                pay = 1.4;
            }
        }
        m.need[a] = 0;
        m.w[a] = r2(cl(m.w[a] + (pay - .5) * .05, .3, 2.5));
        m.act = a;
        return { a, ev };
    }
    // two of them talk: whichever thing one is surest of, and the other hears it
    function converse(a, b, r, t, na, nb) { const ks = Object.keys(a.op).map(Number).filter(i => b.op[i]); if (!ks.length)
        return null; const w = ks.map(i => (.1 + a.op[i][1]) * Math.abs(a.op[i][0]) + (a.on === i ? .4 : 0) + .02); let x = r() * w.reduce((p, q) => p + q), n = 0; while ((x -= w[n]) > 0)
        n++; const i = ks[n], va = a.op[i][0], vb = b.op[i][0], res = sway(b, i, va, .35 + a.tr[1] * .2, t, na), back = sway(a, i, vb, .18, t, nb); return { i, va, vb: b.op[i][0], was: vb, res, back }; }
    const firm = (o) => o[1] > .6 ? 'I am sure of it.' : o[1] > .3 ? 'That is where I have got to.' : 'Ask me again tomorrow, though.';
    const ago = (d) => d < 1 ? 'just now' : d < 12 ? 'a little while ago' : d < 24 ? 'a year ago' : `${Math.floor(d / 12)} years ago`;
    const why = (m, i) => { const q = [...m.mem].reverse().find(q => (q.k === 'turn' || q.k === 'row') && q.x === i), o = m.op[i]; if (q && q.k === 'turn')
        return q.alone ? `I used to think the opposite. Nobody argued me out of it, I just sat with it.${q.by != null ? ` You cannot believe “${side(q.by, m.op[q.by][0]).replace(/\.$/, '')}” and go on as before.` : ''}` : `${q.who === 'you' ? 'You did that. You said your piece and left, and I could not get rid of it.' : `${q.who} talked me round. I am still annoyed about it.`}`; if (q)
        return `${q.who === 'you' ? 'You' : q.who} tried to tell me otherwise, and it only made me surer.`; const b = m.why && m.why[i]; if (b != null && m.op[b])
        return `It follows from the other thing I think. ${side(b, m.op[b][0])}`; return m.tr[2] > .6 ? 'I have always thought so. I do not see why I should stop.' : m.tr[0] > .6 ? 'I turned it over a good many times, and that is the side it landed on.' : 'It is only a feeling. I trust those about half the time.'; };
    // what is on their mind right now, put together from the state above
    function thought(m, r, t) {
        const L = [], g = m.goal, G = GOAL[g[0]];
        L.push([1.1, { s: I, v: 'go', o: N('road') }, g[1] < 1 ? `I have decided to ${G[0]}. I have not told anybody yet.` : `I am trying to ${G[0]}. ${g[1] / G[1] > .7 ? 'I am nearly there, and it worries me what I will do afterwards.' : g[1] / G[1] > .3 ? 'It is going slower than I say it is.' : 'I have made a start.'}`]);
        if (m.on != null && m.op[m.on]) {
            const o = m.op[m.on];
            L.push([1.4, o[0] >= 0 ? T[m.on].cy : T[m.on].cn, `I keep coming back to ${T[m.on].k}. ${side(m.on, o[0])} ${firm(o)}`]);
        }
        for (const q of m.mem.slice(-3)) {
            if (q.k === 'turn')
                L.push([1.8, { s: I, v: 'know', neg: 1 }, `I have changed my mind about ${T[q.x].k}. ${side(q.x, m.op[q.x][0])} ${why(m, q.x)}`]);
            if (q.k === 'row')
                L.push([1.2, { s: I, v: 'burn' }, `${q.who === 'you' ? 'You and I' : `${q.who} and I`} do not agree about ${T[q.x].k}. I thought of a better answer afterwards, on the stairs.`]);
            if (q.k === 'did')
                L.push([1.5, G[3], `${GOAL[q.x][2]} Now I want to ${G[0]}.`]);
        }
        if (m.you.love != null && t - m.you.love < 18)
            L.push([1.3, { s: I, v: 'know', neg: 1 }, m.tr[1] > .5 ? 'Somebody told me they love me. I keep opening the cupboard and forgetting why I came.' : 'Somebody told me they love me. I have checked my accounts twice, to have something else to be sure of.']);
        const weak = Object.keys(m.op).map(Number).sort((a, b) => m.op[a][1] - m.op[b][1])[0];
        if (weak != null && m.op[weak][1] < .3)
            L.push([1, { s: I, v: 'know', neg: 1 }, `I cannot make up my mind about ${T[weak].k}. ${T[weak].q} Some mornings yes, some mornings no.`]);
        const n = m.need.indexOf(Math.max(...m.need));
        L.push([.5, { s: I, v: 'be' }, ['Honestly? Sleep.', 'I have been alone with my own coat all day. It is good that you came.', 'I want to find something out. It does not much matter what.', 'I should be working. I can feel it like a draught.'][n]]);
        const f = L.filter(x => x[2] !== m.lt);
        let x = r() * f.reduce((a, b) => a + b[0], 0), i = 0;
        while ((x -= f[i][0]) > 0)
            i++;
        m.lt = f[i][2];
        return { c: f[i][1], x: f[i][2] };
    }
    // the question they most want you to answer: something they are unsure of and have not asked you yet
    function ask(m, r) { const c = Object.keys(m.op).map(Number).filter(i => !(m.you.asked || []).includes(i)); if (!c.length)
        return null; c.sort((a, b) => m.op[a][1] - m.op[b][1]); return c[Math.floor(r() * Math.min(3, c.length))]; }
    function told(m, i, v, t) {
        (m.you.asked = m.you.asked || []).push(i);
        m.you.said = { ...(m.you.said || {}), [i]: v };
        if (!v) {
            m.you.tr = r2(cl(m.you.tr + .04, 0, 1));
            return { c: { s: N('person'), v: 'know', neg: 1 }, x: 'You do not know either. That is a relief, actually.' };
        }
        const was = m.op[i][0], res = sway(m, i, v, .45 + m.you.tr * .8, t, 'you');
        m.you.tr = r2(cl(m.you.tr + (res === 'row' ? -.08 : .07), 0, 1));
        keep(m, t, 'you', i, { v });
        return res === 'turn' ? { c: { s: I, v: 'go', o: N('road') }, x: [`Hm. I thought the opposite until about four breaths ago. ${side(i, m.op[i][0])} All right. You will have to live with having done that.`, `Say that again. No, do not, I heard it. ${side(i, m.op[i][0])} My whole family is going to be unbearable about this.`, `${side(i, m.op[i][0])} There. I said it out loud and nothing fell on me.`, `I came out for water and now I have to rethink everything. ${side(i, m.op[i][0])}`][(m.mem.length + i + m.you.n) % 4] } : res === 'row' ? { c: { s: I, v: 'burn' }, x: `No. ${side(i, was)} And now I am surer than when you started.` } : res === 'agree' ? { c: { s: { n: 'you' }, v: 'know' }, x: `Yes. ${side(i, m.op[i][0])} I am glad it is not only me.` } : { c: { s: I, v: 'keep', o: N('word') }, x: `${side(i, was)} That is what I would have said. But I will carry yours around for a while and see if it starts to smell.` };
    }
    function meetAgain(m, t) { const q = [...m.mem].reverse().find(q => q.k === 'you'); if (!m.you.n)
        return null; return q ? `You again. You told me ${(q.v ?? 0) > 0 ? 'yes' : 'no'} about ${T[q.x].k}, ${ago(t - q.t)}. ${m.op[q.x][0] * (q.v ?? 0) > 0 ? 'I have been repeating it as if it were mine.' : 'I still think you are wrong.'}` : 'You came back. I had started to think I made you up.'; }
    // what everyone thinks, for the public square
    const poll = (ms) => T.map((q, i) => { const o = ms.map(m => m.op[i]).filter(Boolean); return { i, k: q.k, q: q.q, n: o.length, yes: o.length ? o.filter(v => v[0] >= 0).length / o.length : 0 }; }).filter(x => x.n);
    return { T, GOAL, make, step, converse, sway, ponder, thought, ask, told, why, side, firm, meetAgain, poll };
})();
globalThis.Mind = Mind;
