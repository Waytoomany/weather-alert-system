import "./QuickActionsCard.css"
import {MdOutlinePendingActions} from "react-icons/md";

export default function QuickActionsCard(props) {
    return (
        <div className="actions-card">
            <header className="actions-card-header">
                <MdOutlinePendingActions className="quick-action-icon"/>
                <h3>Quick Actions</h3>
            </header>
            <div className="actions-card-body">
                <button
                    className="request-route-button"
                    onClick={props.onClickRouteChange}
                >
                    Request Route Change
                </button>

                <button
                    className="contact-coordinator-button"
                    onClick={props.callCoordinator}
                >
                    Call Coordinator
                </button>

                <button
                    className="contact-coordinator-button"
                    onClick={props.messageCoordinator}
                >
                    Message Coordinator
                </button>
            </div>
        </div>
    )



}