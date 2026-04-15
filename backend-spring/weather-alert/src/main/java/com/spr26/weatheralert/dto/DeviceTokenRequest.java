package com.spr26.weatheralert.dto;

public class DeviceTokenRequest {
    private String username;
    private String pushToken;
    private String platform;

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getPushToken() { return pushToken; }
    public void setPushToken(String pushToken) { this.pushToken = pushToken; }

    public String getPlatform() { return platform; }
    public void setPlatform(String platform) { this.platform = platform; }
}
