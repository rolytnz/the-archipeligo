export interface CarrierInput {

    forward: boolean;

    backward: boolean;

    left: boolean;

    right: boolean;

    spinLeft: boolean;

    spinRight: boolean;
}


export class CarrierInputService {

    private static input:
        CarrierInput = {

            forward:
                false,

            backward:
                false,

            left:
                false,

            right:
                false,

            spinLeft:
                false,

            spinRight:
                false
        };

    private static initialized =
        false;


    public static get current():
        CarrierInput {

        return this.input;
    }


    public static initialize():
        void {

        if (
            this.initialized
        ) {

            return;
        }

        window.addEventListener(
            "keydown",
            this.onKeyDown
        );

        window.addEventListener(
            "keyup",
            this.onKeyUp
        );

        window.addEventListener(
            "blur",
            this.onBlur
        );

        this.initialized =
            true;
    }


    public static dispose():
        void {

        if (
            !this.initialized
        ) {

            return;
        }

        window.removeEventListener(
            "keydown",
            this.onKeyDown
        );

        window.removeEventListener(
            "keyup",
            this.onKeyUp
        );

        window.removeEventListener(
            "blur",
            this.onBlur
        );

        this.reset();

        this.initialized =
            false;
    }


    private static readonly onKeyDown =
        (
            event: KeyboardEvent
        ): void => {

            this.setKey(
                event.code,
                true
            );
        };


    private static readonly onKeyUp =
        (
            event: KeyboardEvent
        ): void => {

            this.setKey(
                event.code,
                false
            );
        };


    private static readonly onBlur =
        (): void => {

            this.reset();
        };


    private static setKey(
        code: string,
        pressed: boolean
    ): void {

        switch (
            code
        ) {

            case "KeyW":

                this.input.forward =
                    pressed;

                break;

            case "KeyS":

                this.input.backward =
                    pressed;

                break;

            case "KeyA":

                this.input.left =
                    pressed;

                break;

            case "KeyD":

                this.input.right =
                    pressed;

                break;

            case "KeyQ":

                this.input.spinLeft =
                    pressed;

                break;

            case "KeyE":

                this.input.spinRight =
                    pressed;

                break;
        }
    }


    private static reset():
        void {

        this.input.forward =
            false;

        this.input.backward =
            false;

        this.input.left =
            false;

        this.input.right =
            false;

        this.input.spinLeft =
            false;

        this.input.spinRight =
            false;
    }
}