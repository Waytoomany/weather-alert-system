package com.spr26.weatheralert.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import com.spr26.weatheralert.model.AuditLog;

import java.util.List;

public interface AuditRepository extends JpaRepository<AuditLog, String> {
    @Query(value = """
            SELECT
                a.audit_id AS auditId,
                a.timestamp_utc AS timestamp,
            
                COALESCE(
                    NULLIF(TRIM(CONCAT(COALESCE(u.first_name, ''), ' ', COALESCE(u.last_name, ''))), ''),
                    u.username,
                    a.actor_role
                ) AS user,
            
                COALESCE(
                    CASE
                        WHEN LOWER(a.object_type) = 'vehicle' THEN CAST(v.vehicle_id AS CHAR)
                        ELSE NULL
                    END,
                    CASE
                        WHEN LOWER(a.object_type) = 'shipment' THEN CAST(r_from_shipment.vehicle_id AS CHAR)
                        ELSE NULL
                    END,
                    CASE
                        WHEN LOWER(a.object_type) = 'route' THEN CAST(r_from_route.vehicle_id AS CHAR)
                        ELSE NULL
                    END,
                    CAST(v_user.vehicle_id AS CHAR)
                ) AS truckId,
            
                COALESCE(
                    CASE
                        WHEN LOWER(a.object_type) = 'shipment' THEN CAST(s.shipment_id AS CHAR)
                        ELSE NULL
                    END,
                    CASE
                        WHEN LOWER(a.object_type) = 'route' THEN CAST(sr.shipment_id AS CHAR)
                        ELSE NULL
                    END
                ) AS shipmentId,
            
                a.action_type AS action,
            
                CONCAT_WS(
                    ' | ',
                    a.detail,
                    CASE
                        WHEN LOWER(a.object_type) = 'shipment' AND r_from_shipment.route_id IS NOT NULL
                            THEN CONCAT('Route: ', COALESCE(r_from_shipment.title, CONCAT('Route ', r_from_shipment.route_id)))
                        WHEN LOWER(a.object_type) = 'route' AND r_from_route.route_id IS NOT NULL
                            THEN CONCAT('Route: ', COALESCE(r_from_route.title, CONCAT('Route ', r_from_route.route_id)))
                        ELSE NULL
                    END
                ) AS details,
            
                COALESCE(
                    CASE
                        WHEN LOWER(a.object_type) = 'shipment' THEN s.status
                        WHEN LOWER(a.object_type) = 'alert' THEN al.status
                        ELSE NULL
                    END,
                    CASE
                        WHEN LOWER(a.action_type) LIKE '%ack%' THEN 'Acknowledged'
                        WHEN LOWER(a.action_type) LIKE '%approve%' THEN 'Completed'
                        WHEN LOWER(a.action_type) LIKE '%complete%' THEN 'Completed'
                        WHEN LOWER(a.action_type) LIKE '%resolve%' THEN 'Completed'
                        WHEN LOWER(a.action_type) LIKE 'report%' THEN 'Pending'
                        WHEN LOWER(a.action_type) LIKE '%request%' THEN 'Pending'
                        WHEN LOWER(a.action_type) LIKE '%pending%' THEN 'Pending'
                        ELSE 'Recorded'
                    END
                ) AS status
            
            FROM audit_log a
            
            LEFT JOIN users u
                ON u.user_id = a.actor_user_id
            
            LEFT JOIN vehicle v
                ON LOWER(a.object_type) = 'vehicle'
               AND CAST(v.vehicle_id AS CHAR) = CAST(a.object_id AS CHAR)
            
            LEFT JOIN shipment s
                ON LOWER(a.object_type) = 'shipment'
               AND CAST(s.shipment_id AS CHAR) = CAST(a.object_id AS CHAR)
            
            LEFT JOIN routes r_from_shipment
                ON r_from_shipment.route_id = s.route_id
            
            LEFT JOIN routes r_from_route
                ON LOWER(a.object_type) = 'route'
               AND CAST(r_from_route.route_id AS CHAR) = CAST(a.object_id AS CHAR)
            
            LEFT JOIN (
                SELECT route_id, MIN(shipment_id) AS shipment_id
                FROM shipment
                GROUP BY route_id
            ) sr
                ON sr.route_id = r_from_route.route_id
            
            LEFT JOIN alert al
                ON LOWER(a.object_type) = 'alert'
               AND CAST(al.alert_id AS CHAR) = CAST(a.object_id AS CHAR)
            
            LEFT JOIN vehicle v_user
                ON LOWER(TRIM(v_user.description)) = LOWER(TRIM(u.username))
            
            ORDER BY a.timestamp_utc DESC
            """, nativeQuery = true)
    List<Object[]> findAuditTrailRows();
}