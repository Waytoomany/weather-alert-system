package com.spr26.weatheralert.dto;

public class AuditLogResponse {

    private String auditId;
    private String timestamp;
    private String user;
    private String truckId;
    private String shipmentId;
    private String action;
    private String details;
    private String status;

    public AuditLogResponse(){}

    public AuditLogResponse(String auditId, String timestamp, String user, String truckId,
                            String shipmentId, String action, String details, String status)
    {
        this.auditId = auditId;
        this.timestamp = timestamp;
        this.user = user;
        this.truckId = truckId;
        this.shipmentId = shipmentId;
        this.action = action;
        this.details = details;
        this.status = status;
    }

    //Getters
    public String getAuditId()
    {
        return auditId;
    }

    public String getTimestamp()
    {
        return timestamp;
    }

    public String getUser()
    {
        return user;
    }

    public String getTruckId()
    {
        return truckId;
    }

    public String getShipmentId()
    {
        return shipmentId;
    }

    public String getAction()
    {
        return action;
    }

    public String getDetails()
    {
        return details;
    }

    public String getStatus()
    {
        return status;
    }

    //Setters
    public void setAuditId(String auditId)
    {
        this.auditId = auditId;
    }

    public void setTimestamp(String timestamp)
    {
        this.timestamp = timestamp;
    }

    public void setUser(String user)
    {
        this.user = user;
    }

    public void setTruckId(String truckId)
    {
        this.truckId = truckId;
    }

    public void setShipmentId(String shipmentId)
    {
        this.shipmentId = shipmentId;
    }

    public void setAction(String action)
    {
        this.action = action;
    }

    public void setDetails(String details)
    {
        this.details = details;
    }

    public void setStatus(String status)
    {
        this.status = status;
    }
}
