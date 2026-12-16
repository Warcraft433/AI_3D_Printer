package com.printguard.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.Executor;
import java.util.concurrent.ThreadPoolExecutor;

/**
 * Asynchronous execution configuration for non-blocking 3D model slicing,
 * background geometry synthesis, and WebSocket telemetry dispatching.
 */
@Configuration
@EnableAsync
public class AsyncConfig {

    @Value("${printguard.bounded-slicing:false}")
    private boolean boundedSlicing;

    @Bean(name = "taskExecutor")
    public Executor taskExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(boundedSlicing ? 1 : 4);
        executor.setMaxPoolSize(boundedSlicing ? 1 : 16);
        executor.setQueueCapacity(boundedSlicing ? 4 : 100);
        executor.setThreadNamePrefix("PrintGuard-Async-");
        executor.setRejectedExecutionHandler(new ThreadPoolExecutor.CallerRunsPolicy());
        executor.initialize();
        return executor;
    }
}
