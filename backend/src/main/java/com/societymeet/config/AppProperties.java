package com.societymeet.config;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
@Component
@ConfigurationProperties(prefix="societymeet")
public class AppProperties {
 private String adminKey="change-me-local-only";
 public String getAdminKey(){return adminKey;}
 public void setAdminKey(String value){this.adminKey=value;}
}