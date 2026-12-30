/**
 * Statekraft Marketing Site — take one-time values out of the page address
 *
 * BUG-83. Pasted inline into the Webflow head code as the FIRST thing in it,
 * above the Datadog block and above the Google tag that Webflow adds after
 * the head code. Edit it here, then paste it there and publish.
 *
 * The sign-up pages can be opened with a single-use sign-in code (`handoff`)
 * or an email verification code (`otp` with `state`) in the address. Tags
 * that load in the head read the address as they start and send it on, so
 * the values have to leave it before any of them runs. flow-integration.js
 * loads at the end of the page, which is too late for that.
 *
 * The values are kept on window.__skTakenFromAddress for flow-integration.js,
 * which removes that property as soon as it has read it. `state` without
 * `otp` is the Okta sign-in return on /callback and is left alone.
 *
 * If this block is missing, flow-integration.js takes the values from the
 * address itself, as it did before.
 */
(function () {
    try {
        var params = new URLSearchParams(window.location.search);
        var taken = {};
        var found = false;

        var handoff = params.get('handoff');
        if (handoff) {
            taken.handoff = handoff;
            params.delete('handoff');
            found = true;
        }

        var otp = params.get('otp');
        var state = params.get('state');
        if (otp && state) {
            taken.otp = otp;
            taken.state = state;
            params.delete('otp');
            params.delete('state');
            found = true;
        }

        if (!found) return;

        var remaining = params.toString();
        window.history.replaceState(
            null,
            '',
            window.location.pathname + (remaining ? '?' + remaining : '') + window.location.hash
        );
        // Only once the address is clean: if replaceState threw, the values
        // are still in the address and flow-integration.js reads them there.
        window.__skTakenFromAddress = taken;
    } catch (e) { /* leave the address as it is */ }
})();
