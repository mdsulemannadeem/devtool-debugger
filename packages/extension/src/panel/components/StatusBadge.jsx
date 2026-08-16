export default function StatusBadge({ status }) {

    let colorClass =
        "bg-gray-200 text-gray-700";

    if (status >= 200 && status < 300) {

        colorClass =
            "bg-green-100 text-green-700";

    } else if (status >= 400 && status < 500) {

        colorClass =
            "bg-amber-100 text-amber-700";

    } else if (status >= 500) {

        colorClass =
            "bg-red-100 text-red-700";
    }

    return (
        <span
            className={`px-2 py-0.5 rounded text-xs font-medium ${colorClass}`}
        >
            {status || "pending"}
        </span>
    );
}