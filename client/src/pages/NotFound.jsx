import { useNavigate } from "react-router";
import { Message } from "../components/Message.jsx";
import { useLanguage } from "../i18n/useLanguage.js";

export function NotFound() {
    const { t } = useLanguage();
    const navigate = useNavigate();

    return <Message title={t.problem.notFound} action={t.problem.goToday} onAction={() => navigate("/today")} />;
}
