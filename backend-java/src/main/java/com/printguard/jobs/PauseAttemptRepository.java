package com.printguard.jobs;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

interface PauseAttemptRepository extends JpaRepository<PauseAttempt, Long> {
    interface DueAttempt {
        Long getId();
        Long getJobId();
    }

    @org.springframework.data.jpa.repository.Query("""
            select a.id as id, a.job.id as jobId from PauseAttempt a
            where a.state in :states
              and coalesce(a.lastCheckedAt, a.requestedAt) < :cutoff
            order by coalesce(a.lastCheckedAt, a.requestedAt)
            """)
    List<DueAttempt> due(@org.springframework.data.repository.query.Param("states") List<PauseAttempt.State> states,
                         @org.springframework.data.repository.query.Param("cutoff") java.time.OffsetDateTime cutoff,
                         Pageable page);

    Optional<PauseAttempt> findFirstByJobIdOrderByIdDesc(Long jobId);
    List<PauseAttempt> findByJobIdOrderByIdDesc(Long jobId, Pageable page);
}
