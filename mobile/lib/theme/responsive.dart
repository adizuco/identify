import 'package:flutter/material.dart';

/// Screen size buckets for responsive layout decisions.
enum DeviceSize { compact, regular, large, tablet }

class R {
  final BuildContext context;
  final Size size;
  final DeviceSize device;

  R._(this.context, this.size, this.device);

  factory R.of(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final w = size.width;
    DeviceSize d;
    if (w < 340) {
      d = DeviceSize.compact;
    } else if (w < 410) {
      d = DeviceSize.regular;
    } else if (w < 600) {
      d = DeviceSize.large;
    } else {
      d = DeviceSize.tablet;
    }
    return R._(context, size, d);
  }

  double get screenW => size.width;
  double get screenH => size.height;
  bool get isCompact => device == DeviceSize.compact;
  bool get isTablet => device == DeviceSize.tablet;

  /// Horizontal page padding scaled by device size.
  double get hPad {
    switch (device) {
      case DeviceSize.compact:
        return 14;
      case DeviceSize.regular:
        return 18;
      case DeviceSize.large:
        return 20;
      case DeviceSize.tablet:
        return 28;
    }
  }

  /// Vertical page padding.
  double get vPad => isCompact ? 14 : 20;

  /// Card spacing (gap between stat tiles, list items).
  double get gap {
    switch (device) {
      case DeviceSize.compact:
        return 8;
      case DeviceSize.regular:
        return 10;
      case DeviceSize.large:
        return 12;
      case DeviceSize.tablet:
        return 14;
    }
  }

  /// Scaled font size — base size for given device.
  double font(double base) {
    switch (device) {
      case DeviceSize.compact:
        return base * 0.92;
      case DeviceSize.regular:
        return base;
      case DeviceSize.large:
        return base;
      case DeviceSize.tablet:
        return base * 1.05;
    }
  }

  /// Max content width — clamps page content on tablets so it stays readable.
  double get maxContentWidth => isTablet ? 640 : double.infinity;
}

/// Wraps content with max-width constraint and centers it.
/// Use this for screens that may run on tablets / large phones.
class ResponsiveContent extends StatelessWidget {
  final Widget child;
  final double? maxWidth;
  const ResponsiveContent({super.key, required this.child, this.maxWidth});

  @override
  Widget build(BuildContext context) {
    final r = R.of(context);
    return Center(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth ?? r.maxContentWidth),
        child: child,
      ),
    );
  }
}
