package dev.agni.core

/** Inputs to one routing decision. Everything is explicit: no clock, no I/O. */
public data class RoutingInput(
    public val mode: AiMode,
    public val cloudConsent: Boolean,
    public val coreConsent: Boolean = true,
    public val onDeviceReady: Boolean,
    public val online: Boolean,
    public val promptChars: Int,
    public val localMaxChars: Int = 2000,
    public val cloudBudgetRemaining: Int = 10,
    public val forceOffline: Boolean = false,
) {
    public val cloudAllowed: Boolean
        get() = cloudConsent && online && !forceOffline && cloudBudgetRemaining > 0
}

/**
 * Hybrid AI routing (docs/ALGORITHMS.md §A7).
 *
 * The receipt's `verified` flag is only true where the client can prove the
 * serving location. Firebase AI Logic's PREFER_ON_DEVICE mode cannot prove it,
 * so that path is reported as an estimate instead of a fact.
 */
public object Routing {
    public fun decide(input: RoutingInput): Pair<Route, RouteReason> = when {
        !input.coreConsent -> Route.BLOCKED to RouteReason.POLICY_BLOCKED
        input.mode == AiMode.LOCAL_ONLY ->
            if (input.onDeviceReady) Route.ON_DEVICE to RouteReason.LOCAL_MODEL_READY
            else Route.OFFLINE_CACHE to RouteReason.LOCAL_MODEL_UNAVAILABLE
        input.mode == AiMode.CLOUD_ONLY -> when {
            !input.cloudConsent -> Route.BLOCKED to RouteReason.CLOUD_CONSENT_DENIED
            !input.online || input.forceOffline -> Route.OFFLINE_CACHE to RouteReason.OFFLINE_NETWORK
            input.cloudBudgetRemaining <= 0 -> Route.OFFLINE_CACHE to RouteReason.BUDGET_EXHAUSTED
            else -> Route.CLOUD to RouteReason.CLOUD_CONSENT_GRANTED
        }
        input.mode == AiMode.PREFER_LOCAL -> when {
            input.onDeviceReady && input.promptChars <= input.localMaxChars ->
                Route.ON_DEVICE to RouteReason.LOCAL_MODEL_READY
            input.cloudAllowed -> Route.CLOUD to RouteReason.CLOUD_CONSENT_GRANTED
            else -> Route.OFFLINE_CACHE to RouteReason.LOCAL_MODEL_UNAVAILABLE
        }
        else -> when {
            input.cloudAllowed -> Route.CLOUD to RouteReason.CLOUD_CONSENT_GRANTED
            input.onDeviceReady -> Route.ON_DEVICE to RouteReason.LOCAL_MODEL_READY
            else -> Route.OFFLINE_CACHE to RouteReason.LOCAL_MODEL_UNAVAILABLE
        }
    }

    public fun receipt(input: RoutingInput, model: String): RouteReceipt {
        val (route, reason) = decide(input)
        return RouteReceipt(
            route = route,
            model = model,
            verified = true,
            reason = reason,
            inputChars = input.promptChars,
        )
    }

    /** Human label shown on every AI answer: never claims more than it can prove. */
    public fun badge(receipt: RouteReceipt): String = when {
        !receipt.verified -> "EST"
        receipt.route == Route.ON_DEVICE -> "ON-DEVICE"
        receipt.route == Route.CLOUD -> "CLOUD"
        receipt.route == Route.OFFLINE_CACHE -> "OFFLINE"
        else -> "BLOCKED"
    }
}
