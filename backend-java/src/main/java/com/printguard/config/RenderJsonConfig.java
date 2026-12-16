package com.printguard.config;

import com.fasterxml.jackson.core.StreamReadConstraints;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

@Configuration
@Profile("render")
class RenderJsonConfig {
    @Bean
    Jackson2ObjectMapperBuilderCustomizer boundJsonRequests() {
        return builder -> builder.postConfigurer(mapper -> mapper.getFactory().setStreamReadConstraints(
                StreamReadConstraints.builder().maxDocumentLength(32_768).maxStringLength(4096).maxNestingDepth(32).build()));
    }
}
