using System.Collections;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Managers;

/// <summary>
/// Turns a game into bytes and back by copying its fields, private ones included, so the rules don't need to know about saving.
/// Works for numbers, strings, dates, enums, arrays, lists and the project's own classes. An object that is used in several
/// places is still one object afterwards. Fields marked [NonSerialized] and functions are left out.
/// A snapshot starts with a fingerprint of the fields, and can't be loaded once those have changed.
/// </summary>
public static class Snapshot
{
    public static byte[] Save<T>(T value) where T : class
    {
        var content = new JsonArray(Fingerprint(typeof(T)), Encode(value, typeof(T), new(ReferenceEqualityComparer.Instance)));
        using var bytes = new MemoryStream();
        using (var zip = new GZipStream(bytes, CompressionLevel.Fastest))
        using (var writer = new Utf8JsonWriter(zip))
        {
            content.WriteTo(writer);
        }
        return bytes.ToArray();
    }

    /// <returns>Null if this was saved by a version of the game with other fields</returns>
    public static T? Load<T>(byte[] data) where T : class
    {
        using var zip = new GZipStream(new MemoryStream(data), CompressionMode.Decompress);
        var content = JsonNode.Parse(zip)!.AsArray();
        return content[0]!.GetValue<string>() == Fingerprint(typeof(T)) ? (T?)Decode(content[1], typeof(T), []) : null;
    }

    private static JsonNode? Encode(object? value, Type type, Dictionary<object, int> seen)
    {
        type = Nullable.GetUnderlyingType(type) ?? type;
        if (value == null) return null;
        if (IsSimple(type)) return JsonSerializer.SerializeToNode(value, type);
        if (ItemType(type) is { } itemType)
        {
            return new JsonArray([.. ((IEnumerable)value).Cast<object?>().Select(item => Encode(item, itemType, seen))]);
        }

        if (value.GetType() != type) throw new NotSupportedException($"A field of type {type} holds a {value.GetType()}");
        if (!type.IsValueType)
        {
            if (seen.TryGetValue(value, out var number)) return new JsonObject { ["same"] = number };
            seen.Add(value, seen.Count);
        }
        return new JsonArray([.. FieldsOf(type).Select(field => Encode(field.GetValue(value), field.FieldType, seen))]);
    }

    private static object? Decode(JsonNode? node, Type type, List<object> seen)
    {
        type = Nullable.GetUnderlyingType(type) ?? type;
        if (node == null) return null;
        if (IsSimple(type)) return node.Deserialize(type);
        if (node is JsonObject same) return seen[same["same"]!.GetValue<int>()];

        var parts = node.AsArray();
        if (ItemType(type) is { } itemType)
        {
            var items = Array.CreateInstance(itemType, parts.Count);
            for (var i = 0; i < parts.Count; i++)
            {
                items.SetValue(Decode(parts[i], itemType, seen), i);
            }
            if (type.IsArray) return items;
            return Activator.CreateInstance(type.IsInterface ? typeof(List<>).MakeGenericType(itemType) : type, items);
        }

        var value = RuntimeHelpers.GetUninitializedObject(type);
        if (!type.IsValueType) seen.Add(value);
        foreach (var (field, part) in FieldsOf(type).Zip(parts))
        {
            field.SetValue(value, Decode(part, field.FieldType, seen));
        }
        return value;
    }

    private static bool IsSimple(Type type) =>
        type.IsPrimitive || type.IsEnum || type == typeof(string) || type == typeof(Guid) || type == typeof(DateOnly) || type == typeof(DateTime);

    private static Type? ItemType(Type type)
    {
        if (type.IsArray) return type.GetElementType();
        if (!type.IsGenericType) return null;
        var kind = type.GetGenericTypeDefinition();
        return kind == typeof(List<>) || kind == typeof(LinkedList<>) || kind == typeof(IReadOnlyList<>) ? type.GetGenericArguments()[0] : null;
    }

    private static IEnumerable<FieldInfo> FieldsOf(Type? type)
    {
        for (; type != null && type != typeof(object) && type != typeof(ValueType); type = type.BaseType)
        {
            var fields = type.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly);
            foreach (var field in fields.OrderBy(field => field.Name, StringComparer.Ordinal))
            {
                if (!field.IsDefined(typeof(NonSerializedAttribute)) && !typeof(Delegate).IsAssignableFrom(field.FieldType)) yield return field;
            }
        }
    }

    private static string Fingerprint(Type root)
    {
        var text = new StringBuilder();
        var described = new HashSet<Type>();
        Describe(root);
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text.ToString())))[..16];

        void Describe(Type type)
        {
            type = Nullable.GetUnderlyingType(type) ?? type;
            text.Append(type).Append(' ');
            if (IsSimple(type) || !described.Add(type)) return;
            if (ItemType(type) is { } itemType)
            {
                Describe(itemType);
                return;
            }
            foreach (var field in FieldsOf(type))
            {
                text.Append(field.Name).Append(':');
                Describe(field.FieldType);
            }
        }
    }
}
