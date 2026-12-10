package com.campusplan.util;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.LongSupplier;

/**
 * 로그인 시도 횟수 제한. 한 계정에서 시도가 maxAttempts 번에 이르면 lockMillis 동안 그 계정의 로그인을 막습니다.
 *
 * 시도는 비밀번호를 검증하기 전에 먼저 세므로, 동시에 여러 요청을 보내도 비밀번호 검증은 잠기기 전까지 maxAttempts 번만 일어납니다.
 * 로그인에 성공하면 횟수를 지웁니다. 마지막 시도로부터 lockMillis 가 지나면 횟수도 처음부터 셉니다.
 * 상태는 서버 메모리에만 있어서 서버를 다시 시작하면 사라집니다. (서버 한 대 기준)
 *
 * key 는 DB 에 저장된 계정의 login_id 를 씁니다. 사용자가 입력한 아이디는 대소문자나 악센트가 달라도
 * 같은 계정으로 찾아지는 경우가 있어, 입력값을 key 로 쓰면 그 차이로 제한을 피할 수 있기 때문입니다.
 */
public final class LoginAttemptLimiter {

    private record State(int attempts, long lastAttemptAt, long lockedUntil) {
    }

    private final int maxAttempts;
    private final long lockMillis;
    private final LongSupplier clock;
    private final ConcurrentHashMap<String, State> states = new ConcurrentHashMap<>();

    public LoginAttemptLimiter(int maxAttempts, long lockMillis, LongSupplier clock) {
        this.maxAttempts = maxAttempts;
        this.lockMillis = lockMillis;
        this.clock = clock;
    }

    /**
     * 시도 한 번을 셉니다. 이미 잠겨 있으면 세지 않고 남은 잠금 시간(ms)을 돌려주고, 시도할 수 있으면 0 을 돌려줍니다.
     * 이 시도로 횟수가 maxAttempts 에 이르면 그 즉시 잠기고, 이 시도의 비밀번호 검증은 그대로 진행됩니다.
     */
    public long tryAcquire(String key) {
        long now = clock.getAsLong();
        AtomicLong remaining = new AtomicLong();
        states.compute(key, (k, state) -> {
            if (state != null && state.lockedUntil() > now) {
                remaining.set(state.lockedUntil() - now);
                return state;
            }
            boolean fresh = state == null
                    || state.lockedUntil() != 0            // 잠금이 끝났다
                    || now - state.lastAttemptAt() >= lockMillis; // 마지막 시도가 오래전이다
            int attempts = fresh ? 1 : state.attempts() + 1;
            return new State(attempts, now, attempts >= maxAttempts ? now + lockMillis : 0);
        });
        return remaining.get();
    }

    /** 지금 잠겨 있으면 남은 잠금 시간(ms), 아니면 0 */
    public long remainingLockMillis(String key) {
        State state = states.get(key);
        if (state == null) {
            return 0;
        }
        return Math.max(0, state.lockedUntil() - clock.getAsLong());
    }

    /** 로그인에 성공했을 때 횟수를 지웁니다. */
    public void reset(String key) {
        states.remove(key);
    }
}
