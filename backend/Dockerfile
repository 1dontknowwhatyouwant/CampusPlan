# 백엔드 이미지: Maven(JDK 17)으로 WAR 를 빌드하고 Tomcat 10.1 에 올립니다.
# 빌드 컨텍스트는 backend/ 입니다. (deploy/docker-compose.yml 이 사용)

FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B package -DskipTests

FROM tomcat:10.1-jre17-temurin
# 기본 예제·관리 앱은 지우고 ROOT 로 배포한다.
RUN rm -rf /usr/local/tomcat/webapps/* \
 # 프록시(Caddy)가 보낸 X-Forwarded-Proto 를 읽어, https 로 들어온 요청이면 세션 쿠키에 Secure 를 붙인다.
 # (신뢰하는 프록시 범위는 기본값인 사설 IP 대역이다. 컨테이너 네트워크 안에서만 쓴다)
 && sed -i 's#</Host>#  <Valve className="org.apache.catalina.valves.RemoteIpValve" />\n      </Host>#' /usr/local/tomcat/conf/server.xml
COPY --from=build /src/target/campusplan-api.war /usr/local/tomcat/webapps/ROOT.war
EXPOSE 8080
