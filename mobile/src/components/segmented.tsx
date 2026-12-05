import type { ComponentType } from "react";
import RNSegmentedControl, { type SegmentedControlProps } from "@react-native-segmented-control/segmented-control";

/** The system segmented control (UISegmentedControl on iOS). The package
 * types its class against older React Native typings, hence the cast. */
export const Segmented = RNSegmentedControl as unknown as ComponentType<SegmentedControlProps>;
