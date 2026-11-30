const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const projectId = 30;
const progressId = 80;
const tester = { tester_id: 50, progress_id: progressId };
const project = { id: projectId, status: 'active', testers: [tester] };
const initialCatchup = { requestableMissedDays: [7], requestedDays: [], states: {} };
const storage = new Map([[
    'pc_activity_cache_v2_30',
    JSON.stringify({
        loadedAt: Date.now() - 100000, control: [{ proofId: 71 }], others: [],
        catchupByProgress: { [progressId]: initialCatchup },
    }),
]]);

let rootPresent = true;
const reads = [];
const fixture = {
    console, myProjects: [project], App: { testingControlEnabled: true }, API_BASE: '/api',
    document: { getElementById: id => id === 'pc-today-30' && rootPresent ? {} : null },
    localStorage: {
        getItem: key => storage.get(key),
        setItem: (key, value) => storage.set(key, value),
    },
    fetch: async () => ({
        ok: true,
        json: async () => ({ status: 'success', request: { state: 'requested', id: 123, missed_testing_day: 7 } }),
    }),
    fetchWithRetry: url => new Promise(resolve => {
        assert.match(url, /testing-control\/testers/);
        reads.push(catchup => resolve({
            ok: true,
            json: async () => ({
                status: 'success',
                items: [{ progress_id: progressId, catchup_proof: catchup }],
            }),
        }));
    }),
};
fixture.window = fixture;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/project-today.js'), 'utf8'), fixture);

(async () => {
    fixture.ProjectToday.refresh(projectId);
    assert.equal(reads.length, 1, 'The earlier snapshot is in flight');
    // The card can be removed from the DOM while the request is in flight.
    rootPresent = false;
    await fixture.pcSubmitCatchupProofRequest(projectId, tester.tester_id, 7);
    assert.equal(reads.length, 2);
    const getEntry = () => fixture.ProjectToday.getCacheEntry(projectId);
    const getReason = () => fixture.ProjectToday.collectCatchupAttentionReasons(project, tester)[0];
    assert.equal(getEntry().control[0].proofId, 71, 'The previous reports remain visible during refresh');
    assert.equal(getReason().proofRequestId, 123, 'Confirmed catch-up is shown immediately');

    reads[0]({ requestable_missed_days: [7] });
    await new Promise(setImmediate);
    assert.equal(getReason().proofRequestId, 123, 'Earlier GET cannot overwrite the confirmed mutation');
    assert.equal(getEntry().loading, true, 'Only the newer refresh can finish hydration');

    reads[1]({ requested_days: [7], requests: [{ id: 123, missed_testing_day: 7, state: 'requested' }] });
    await new Promise(setImmediate);
    assert.equal(getEntry().loading, false);
    assert.equal(getReason().proofRequestId, 123);
    console.log('Attention catch-up retains the current view and rejects stale responses');
})().catch(error => { console.error(error); process.exitCode = 1; });
