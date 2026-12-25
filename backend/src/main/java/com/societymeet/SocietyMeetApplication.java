package com.societymeet;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.PropertySource;
@SpringBootApplication
@PropertySource("classpath:societymeet-member-mapping.properties")
public class SocietyMeetApplication {
 public static void main(String[] args) { SpringApplication.run(SocietyMeetApplication.class, args); }
}