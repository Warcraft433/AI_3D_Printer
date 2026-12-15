package com.printguard.jobs;

import com.printguard.logs.ErrorLogEntity;
import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "print_jobs_pause_attempt")
class PauseAttempt {
    enum State { REQUESTED, ALERT_ONLY, REJECTED, UNCONFIRMED, CONFIRMED, JOB_CHANGED }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.CASCADE)
    PrintJobEntity job;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "incident_id")
    @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.SET_NULL)
    ErrorLogEntity incident;

    @Column(name = "pause_cycle", nullable = false)
    long pauseCycle;

    @Column(name = "triggered_by", nullable = false)
    Long triggeredBy;

    @Column(name = "detected_at", nullable = false)
    OffsetDateTime detectedAt;

    @Column(name = "requested_at")
    OffsetDateTime requestedAt;

    @Column(name = "resolved_at")
    OffsetDateTime resolvedAt;

    @Column(name = "last_checked_at")
    OffsetDateTime lastCheckedAt;

    @Column(nullable = false)
    double confidence;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    State state;

    @Column(nullable = false, length = 60)
    String detail;

    @Column(name = "command_outcome", length = 60)
    String commandOutcome;

    @Column(name = "gcode_path", nullable = false, length = 500)
    String gcodePath;
}
