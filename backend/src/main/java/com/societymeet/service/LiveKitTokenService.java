package com.societymeet.service;

import java.time.Instant;
import java.util.Map;
import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Service
public class LiveKitTokenService {
    @Value("${livekit.url:}") private String liveKitUrl;
    @Value("${livekit.api-key:}") private String apiKey;
    @Value("${livekit.api-secret:}") private String apiSecret;
    @Value("${livekit.token-ttl-seconds:3600}") private long ttlSeconds;

    public Map<String, String> createToken(String identity, String displayName, String roomName, boolean host) {
        if (liveKitUrl.isBlank() || apiKey.isBlank() || apiSecret.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "LiveKit is not configured. Set LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET on the backend.");
        }
        Instant now = Instant.now();
        String token = JWT.create()
            .withIssuer(apiKey)
            .withSubject(identity)
            .withIssuedAt(now)
            .withNotBefore(now.minusSeconds(5))
            .withExpiresAt(now.plusSeconds(Math.max(300, Math.min(ttlSeconds, 86400))))
            .withClaim("name", displayName)
            .withClaim("video", Map.of(
                "roomJoin", true,
                "room", roomName,
                "canPublish", true,
                "canSubscribe", true,
                "canPublishData", true
            ))
            .sign(Algorithm.HMAC256(apiSecret));
        return Map.of("serverUrl", liveKitUrl, "token", token, "roomName", roomName,
            "identity", identity, "role", host ? "HOST" : "MEMBER");
    }
}
