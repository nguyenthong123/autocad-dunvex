// Part of the Chili3d Project, under the AGPL-3.0 License.
// See LICENSE file in the project root for full license information.

export interface CommandGuideCard {
    commandKey: string;
    aliases: string[];
    category:
        | "create"
        | "modify"
        | "measure"
        | "annotate"
        | "boolean"
        | "convert"
        | "sketch"
        | "parametric"
        | "pro";
    modelingMode: "direct" | "parametric" | "sketch" | "pro";
    purpose: string;
    whenToUse: string[];
    whenNotToUse: string[];
    requiredPreconditions: string[];
    acceptedSelectionTypes: string[];
    forbiddenInputs: string[];
    inputSequence: string[];
    geometryConstraints: string[];
    consumesInputs: boolean;
    replacesInputs: boolean;
    affectsFeatureHistory: boolean;
    commonFailures: string[];
    recoverySteps: string[];
    verificationSteps: string[];
    userStepByStepGuide: string[];
}
