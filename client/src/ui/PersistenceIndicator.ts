export class PersistenceIndicator {

    private static readonly VisibleMilliseconds =
        5000;

    private static element:
        HTMLImageElement | null =
            null;

    private static hideTimer:
        number | null =
            null;


    public static initialize():
        void {

        if (
            this.element
        ) {

            return;
        }

        const element =
            document.createElement(
                "img"
            );

        element.id =
            "persistenceIndicator";

        element.src =
            "/icon-128px.png";

        element.alt =
            "";

        element.setAttribute(
            "aria-hidden",
            "true"
        );

        document.body.appendChild(
            element
        );

        this.element =
            element;
    }


    public static flash():
        void {

        const element =
            this.element;

        if (
            !element
        ) {

            return;
        }

        if (
            this.hideTimer !==
                null
        ) {

            window.clearTimeout(
                this.hideTimer
            );
        }

        element.classList.remove(
            "persistence-indicator--visible"
        );

        //
        // Force the browser to observe the hidden
        // state so repeated saves restart the
        // transition cleanly.
        //

        void element.offsetWidth;

        element.classList.add(
            "persistence-indicator--visible"
        );

        this.hideTimer =
            window.setTimeout(
                () => {

                    element.classList.remove(
                        "persistence-indicator--visible"
                    );

                    this.hideTimer =
                        null;
                },
                this.VisibleMilliseconds
            );
    }
}