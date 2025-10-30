using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PlcWebTestt.Context;
using PlcWebTestt.Model;
using S7.Net;

namespace WebPlcTestt.Controllers
{
    [ApiController]
    [Route("api/plc")]
    public class PlcController : ControllerBase
    {
        private readonly PlcContext _context;

        public PlcController(PlcContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<IActionResult> GetTags()
        {
            var tags = await _context.PlcTags.ToListAsync();
            return Ok(tags);
        }
        [HttpPost("read")]
        public async Task<IActionResult> ReadTags([FromBody] List<PlcTag> tags)
        {
            var results = new List<object>();

            foreach (var tag in tags)
            {
                try
                {
                    using var plc = new Plc(CpuType.S71200, tag.PlcIp, 0, 1);
                    plc.Open();

                    if (!plc.IsConnected)
                    {
                        results.Add(new { Tag = tag.TagAciklama ?? tag.TagAciklama, Address = tag.Address, OkunanDeger = "PLC bağlantısı yok", Zaman = DateTime.Now });
                        continue;
                    }

                    var rawValue = plc.Read(tag.Address);

                    object? result = tag.DataType.ToLower() switch
                    {
                        "bool" => rawValue is bool b ? b : Convert.ToBoolean(rawValue),
                        "int16" => rawValue is short s ? s : Convert.ToInt16(rawValue),
                        "int32" => rawValue is int i ? i : Convert.ToInt32(rawValue),
                        "real" => rawValue is float f ? f : Convert.ToSingle(rawValue),
                        _ => rawValue?.ToString()
                    };

                    plc.Close();

                    results.Add(new
                    {
                        Tag = tag.TagAciklama ?? tag.TagAciklama,
                        Address = tag.Address,
                        OkunanDeger = result?.ToString() ?? "Null değer",
                        Zaman = DateTime.Now
                    });
                }
                catch (Exception ex)
                {
                    results.Add(new { Tag = tag.TagAciklama, Address = tag.Address, OkunanDeger = $"Hata: {ex.Message}", Zaman = DateTime.Now });
                }
            }

            return Ok(results);
        }


        // 2. Yeni Tag ekle
        [HttpPost("add")]
        public async Task<IActionResult> AddTag([FromBody] PlcTag tag)
        {
            _context.PlcTags.Add(tag);
            await _context.SaveChangesAsync();
            return Ok(tag);
        }

        // 3. Tag güncelle
        [HttpPut("update/{id}")]
        public async Task<IActionResult> UpdateTag(int id, [FromBody] PlcTag tag)
        {
            var existing = await _context.PlcTags.FindAsync(id);
            if (existing == null) return NotFound();

            existing.TagAciklama = tag.TagAciklama;
            existing.Address = tag.Address;
            existing.DataType = tag.DataType;
            existing.PlcIp = tag.PlcIp;
            existing.OkunanDeger = tag.OkunanDeger;
            existing.YazilacakDeger = tag.YazilacakDeger;
            existing.Kaydet = tag.Kaydet;

            await _context.SaveChangesAsync();
            return Ok(existing);
        }

        [HttpPost("read-tag")]
        public IActionResult ReadPlcTag([FromBody] PlcTag tag)
        {
            try
            {
                using var plc = new Plc(CpuType.S71200, tag.PlcIp, 0, 1);
                plc.Open();

                if (!plc.IsConnected)
                    return BadRequest("PLC bağlantısı kurulamadı.");

                var rawValue = plc.Read(tag.Address);

                if (rawValue == null)
                    return BadRequest("PLC'den değer okunamadı.");

                object? result = tag.DataType.ToLower() switch
                {
                    "bool" => rawValue is bool b ? b : Convert.ToBoolean(rawValue),
                    "int16" => rawValue is short s ? s : Convert.ToInt16(rawValue),
                    "int32" => rawValue is int i ? i : Convert.ToInt32(rawValue),
                    "real" => rawValue is float f ? f : Convert.ToSingle(rawValue),
                    _ => null
                };

                plc.Close();

                if (result == null)
                    return BadRequest("Desteklenmeyen veri tipi veya dönüşüm hatası.");

                return Ok(new
                {
                    Tag = tag.TagAciklama,
                    Address = tag.Address,
                    OkunanDeger = result.ToString(),
                    Zaman = DateTime.Now
                });
            }
            catch (Exception ex)
            {
                return BadRequest($"Hata: {ex.Message}");
            }
        }


        // 5. Tek bir Tag için PLC’ye yaz
        [HttpPost("write-tag")]
        public IActionResult WritePlcTag([FromBody] PlcTag tag)
        {
            try
            {
                using var plc = new Plc(CpuType.S71200, tag.PlcIp, 0, 1);
                plc.Open();

                object? valueToWrite = tag.DataType switch
                {
                    "Bool" => bool.Parse(tag.YazilacakDeger ?? "false"),
                    "Int16" => short.Parse(tag.YazilacakDeger ?? "0"),
                    "Int32" => int.Parse(tag.YazilacakDeger ?? "0"),
                    "Real" => float.Parse(tag.YazilacakDeger ?? "0"),
                    _ => null
                };

                if (valueToWrite is null)
                    return BadRequest("Desteklenmeyen veri tipi.");

                plc.Write(tag.Address, valueToWrite);

                plc.Close();

                return Ok(new { Message = "Yazma işlemi başarılı" });
            }
            catch (Exception ex)
            {
                return BadRequest($"Hata: {ex.Message}");
            }
        }

        // 6. Kaydedilecek tüm tag’leri 1 defada oku ve SQL’e yaz
        [HttpPost("bulk-read")]
        public async Task<IActionResult> BulkReadAndSave()
        {
            var kaydedilecekler = await _context.PlcTags.Where(t => t.Kaydet).ToListAsync();

            foreach (var tag in kaydedilecekler)
            {
                try
                {
                    using var plc = new Plc(CpuType.S71200, tag.PlcIp, 0, 1);
                    plc.Open();

                    var rawValue = plc.Read(tag.Address);

                    object? result = tag.DataType switch
                    {
                        "Bool" => rawValue,
                        "Int16" => Convert.ToInt16(rawValue),
                        "Int32" => Convert.ToInt32(rawValue),
                        "Real" => Convert.ToSingle(rawValue),
                        _ => null
                    };

                    tag.OkunanDeger = result?.ToString();
                    tag.Timestamp = DateTime.Now;

                    plc.Close();
                }
                catch
                {
                    tag.OkunanDeger = "HATA";
                    tag.Timestamp = DateTime.Now;
                }
            }

            await _context.SaveChangesAsync();
            return Ok("Okuma ve kayıt işlemi tamamlandı.");
        }

        // 7. React'tan gelen doğrudan yazma isteği için özel endpoint
        [HttpPost("write")]
        public IActionResult WriteToPlc([FromBody] PlcWriteRequest request)
        {
            try
            {
                using var plc = new Plc(CpuType.S71200, request.IpAddress, 0, 1);
                plc.Open();
                if (!plc.IsConnected) return BadRequest("PLC'ye bağlanılamadı.");

                switch (request.DataType.ToLower())
                {
                    case "int16":
                        plc.Write(request.Address, Convert.ToInt16(request.Value));
                        break;
                    case "int32":
                        plc.Write(request.Address, Convert.ToInt32(request.Value));
                        break;
                    case "real":
                        plc.Write(request.Address, Convert.ToSingle(request.Value));
                        break;
                    case "bool":
                        plc.Write(request.Address, Convert.ToBoolean(request.Value));
                        break;
                    default:
                        return BadRequest("Desteklenmeyen veri tipi.");
                }

                return Ok("Yazma başarılı.");
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Hata: {ex.Message}");
            }
        }

        // Yazma için DTO
        public class PlcWriteRequest
        {
            public string IpAddress { get; set; } = string.Empty;
            public string Address { get; set; } = string.Empty;
            public string DataType { get; set; } = string.Empty;
            public string Value { get; set; } = string.Empty;
        }

    }
}
