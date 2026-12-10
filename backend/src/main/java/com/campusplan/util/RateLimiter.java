package com.campusplan.util;

import java.util.ArrayDeque;
import java.util.function.LongSupplier;

/**
 * 서버 전체에서 windowMillis 동안 maxEvents 번까지만 허용합니다. (회원가입 남용 방지)
 *
 * 사용자별이 아니라 서버 전체 기준입니다. 배포 구성에서는 요청이 Vercel 을 거쳐 들어와
 * 서버가 보는 IP 가 사용자 IP 가 아니기 때문입니다. 상태는 서버 메모리에만 있습니다.
 */
public final class RateLimiter {

    private final int maxEvents;
    private final long windowMillis;
    private final LongSupplier clock;
    private final ArrayDeque<Long> events = new ArrayDeque<>();

    public RateLimiter(int maxEvents, long windowMillis, LongSupplier clock) {
        this.maxEvents = maxEvents;
        this.windowMillis = windowMillis;
        this.clock = clock;
    }

    /** 허용되면 한 번을 세고 0, 한도에 이르렀으면 세지 않고 다시 시도할 수 있을 때까지 남은 시간(ms) */
    public synchronized long tryAcquire() {
        long now = clock.getAsLong();
        while (!events.isEmpty() && now - events.peekFirst() >= windowMillis) {
            events.pollFirst();
        }
        if (events.size() >= maxEvents) {
            return Math.max(1, events.peekFirst() + windowMillis - now);
        }
        events.addLast(now);
        return 0;
    }
}
