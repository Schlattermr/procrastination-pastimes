namespace Engines;

/// <summary>A color that a phone's camera saw</summary>
public record CameraColor(byte Red, byte Green, byte Blue)
{
    public string Hex => $"#{Red:x2}{Green:x2}{Blue:x2}";

    /// <summary>What people would call it. Dull colors have names of their own, or every floor and hand would be orange.</summary>
    public string Name
    {
        get
        {
            double max = Math.Max(Red, Math.Max(Green, Blue));
            double min = Math.Min(Red, Math.Min(Green, Blue));
            var value = max / 255;
            var saturation = max == 0 ? 0 : (max - min) / max;
            if (value < 0.18) return "Black";
            if (saturation < 0.16) return value > 0.8 ? "White" : "Gray";

            var span = max - min;
            var hue = 60 * (max == Red ? (Green - Blue) / span : max == Green ? 2 + (Blue - Red) / span : 4 + (Red - Green) / span);
            if (hue < 0) hue += 360;
            return hue switch
            {
                < 12 or >= 345 => saturation < 0.55 && value > 0.65 ? "Pink" : value < 0.35 ? "Brown" : "Red",
                < 45 => value < 0.6 ? "Brown" : saturation < 0.6 ? "Beige" : "Orange",
                < 70 => saturation < 0.35 ? "Beige" : "Yellow",
                < 165 => "Green",
                < 255 => "Blue",
                < 300 => "Purple",
                _ => value < 0.45 ? "Purple" : "Pink"
            };
        }
    }

    /// <summary>How different two colors look: below 10 is hardly visible, and black and white are 100 apart</summary>
    public double DistanceTo(CameraColor other)
    {
        var (l1, a1, b1) = Lab();
        var (l2, a2, b2) = other.Lab();
        return Math.Sqrt((l1 - l2) * (l1 - l2) + (a1 - a2) * (a1 - a2) + (b1 - b2) * (b1 - b2));
    }

    // CIELAB, in which equal distances look equally different
    private (double L, double A, double B) Lab()
    {
        var (r, g, b) = (Linear(Red), Linear(Green), Linear(Blue));
        var x = Curve((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
        var y = Curve(0.2126 * r + 0.7152 * g + 0.0722 * b);
        var z = Curve((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
        return (116 * y - 16, 500 * (x - y), 200 * (y - z));

        static double Linear(byte part) => part / 255.0 is var c && c <= 0.04045 ? c / 12.92 : Math.Pow((c + 0.055) / 1.055, 2.4);
        static double Curve(double t) => t > 0.008856 ? Math.Cbrt(t) : 7.787 * t + 16.0 / 116;
    }
}
