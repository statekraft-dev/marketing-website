/**
 * Statekraft Marketing Site — Datadog RUM Initialization
 *
 * Shares the RUM application with apps/next-web and apps/next-app — same
 * applicationId / clientToken — so cross-surface user journeys join on the
 * Okta sub set via DD_RUM.setUser in flow-integration.js.
 *
 * Region: AP2
 */
(function (h, o, u, n, d) {
    h = h[d] = h[d] || { q: [], onReady: function (c) { h.q.push(c); } };
    d = o.createElement(u); d.async = 1; d.src = n;
    n = o.getElementsByTagName(u)[0]; n.parentNode.insertBefore(d, n);
})(window, document, 'script', 'https://www.datadoghq-browser-agent.com/ap2/v6/datadog-rum.js', 'DD_RUM');

// STK-1982: never record a sign-in code or session token. The subscribe page
// can be opened with `handoff` (single-use code) or `token` in its address;
// both are replaced before an event leaves the browser. The second pattern
// covers a page address carried percent-encoded inside another request, as
// analytics hits do.
function scrubAddress(text) {
    if (typeof text !== 'string' || text.length === 0) return text;
    return text
        .replace(/([?&])(handoff|token)=[^&#\s]*/gi, '$1$2=REDACTED')
        .replace(/(%3F|%26)(handoff|token)%3D[^%&#\s]*/gi, '$1$2%3DREDACTED');
}
function scrubEvent(event) {
    try {
        if (event.view) {
            if (event.view.url) event.view.url = scrubAddress(event.view.url);
            if (event.view.referrer) event.view.referrer = scrubAddress(event.view.referrer);
        }
        if (event.resource && event.resource.url) event.resource.url = scrubAddress(event.resource.url);
        if (event.error) {
            // A script written into the page is reported under the page address,
            // so a stack or message can carry it.
            if (event.error.stack) event.error.stack = scrubAddress(event.error.stack);
            if (event.error.message) event.error.message = scrubAddress(event.error.message);
            if (event.error.handling_stack) event.error.handling_stack = scrubAddress(event.error.handling_stack);
            if (event.error.resource && event.error.resource.url) {
                event.error.resource.url = scrubAddress(event.error.resource.url);
            }
        }
        if (event.long_task && event.long_task.scripts) {
            for (var i = 0; i < event.long_task.scripts.length; i++) {
                var script = event.long_task.scripts[i];
                if (!script) continue;
                if (script.source_url) script.source_url = scrubAddress(script.source_url);
                if (script.invoker) script.invoker = scrubAddress(script.invoker);
            }
        }
    } catch (e) { /* never block an event on the scrub */ }
    return true;
}

// Session Replay stores the page address with each snapshot and does not pass
// through beforeSend. Start it only once the address holds no code or token;
// if that has not happened after 20 seconds, this page is not recorded.
function startReplayWhenAddressIsClean(triesLeft) {
    try {
        if (!/[?&](handoff|token)=/i.test(window.location.search || '')) {
            window.DD_RUM.startSessionReplayRecording();
            return;
        }
        if (triesLeft > 0) setTimeout(function () { startReplayWhenAddressIsClean(triesLeft - 1); }, 500);
    } catch (e) { /* no recording is the safe result */ }
}

window.DD_RUM.onReady(function () {
    var host = '';
    var search = '';
    try { host = window.location.hostname || ''; } catch (e) { /* noop */ }
    try { search = window.location.search || ''; } catch (e) { /* noop */ }

    var override = '';
    try { override = (new URLSearchParams(search).get('env') || '').toUpperCase(); } catch (e) { /* noop */ }

    var env;
    if (override === 'DEV' || override === 'UAT') {
        env = override;
    } else if (override === 'PRODUCTION' || override === 'PROD') {
        env = 'Prod';
    } else if (host === 'statekraft.au' || host === 'www.statekraft.au' || host === 'join.statekraft.au') {
        env = 'Prod';
    } else if (host.indexOf('.webflow.io') !== -1) {
        env = 'UAT';
    } else {
        env = 'UAT';
    }

    window.DD_RUM.init({
        applicationId: '8e9f2a64-cf2f-4a25-94c3-286ec0cdf374',
        clientToken: 'puba25944d4e34f49676b2f1afd5092115e',
        site: 'ap2.datadoghq.com',
        service: 'statekraft-marketing',
        env: env,
        sessionSampleRate: 100,
        sessionReplaySampleRate: 20,
        defaultPrivacyLevel: 'mask-user-input',
        trackUserInteractions: true,
        trackResources: true,
        trackLongTasks: true,
        startSessionReplayRecordingManually: true,
        beforeSend: scrubEvent,
    });

    startReplayWhenAddressIsClean(40);
});
